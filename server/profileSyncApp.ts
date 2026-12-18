import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express, { Express, NextFunction, Request, Response } from 'express';

export interface ProfileSyncOptions {
  dataDir?: string;
  allowedOrigins?: string[];
}

interface StoredUserRecord {
  username: string;
  usernameKey: string;
  passwordSalt: string;
  passwordHash: string;
  version: number;
  profile: Record<string, unknown> | null;
  createdAt: number;
  updatedAt: number;
}

interface SessionRecord {
  usernameKey: string;
  expiresAt: number;
}

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days
const SCRYPT_KEYLEN = 64;
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 } as const;

function safeResolveInDir(baseDir: string, filename: string): string {
  const normalizedBase = path.resolve(baseDir);
  const resolved = path.resolve(normalizedBase, filename);
  if (resolved !== normalizedBase && !resolved.startsWith(normalizedBase + path.sep)) {
    throw new Error('Resolved path escapes configured data directory');
  }
  return resolved;
}

function scryptAsync(password: string, salt: string): Promise<string> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, SCRYPT_KEYLEN, SCRYPT_PARAMS, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey.toString('hex'));
    });
  });
}

async function verifyPasswordHash(password: string, salt: string, storedHex: string): Promise<boolean> {
  const derivedHex = await scryptAsync(password, salt);
  const derivedBuf = Buffer.from(derivedHex, 'hex');
  const storedBuf = Buffer.from(storedHex, 'hex');
  if (derivedBuf.length !== storedBuf.length || derivedBuf.length === 0) {
    return false;
  }
  return crypto.timingSafeEqual(derivedBuf, storedBuf);
}

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function isValidUsername(username: string): boolean {
  const trimmed = username.trim();
  return /^[a-zA-Z0-9_ .-]{2,32}$/.test(trimmed);
}

function isValidPassword(password: unknown): password is string {
  return typeof password === 'string' && password.length >= 4 && password.length <= 128;
}

function stripUnsafeKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => stripUnsafeKeys(item));
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      out[k] = stripUnsafeKeys(v);
    }
    return out;
  }
  return value;
}

function sanitizeProfilePayload(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  return stripUnsafeKeys(raw) as Record<string, unknown>;
}

function buildAllowedOrigins(extra?: string[]): Set<string> {
  const origins = new Set<string>([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
  ]);
  if (process.env.APP_URL) {
    try {
      origins.add(new URL(process.env.APP_URL).origin);
    } catch {
      // Ignore malformed APP_URL
    }
  }
  if (extra) {
    for (const item of extra) {
      try {
        origins.add(new URL(item).origin);
      } catch {
        // Ignore invalid origin
      }
    }
  }
  return origins;
}

export function createProfileSyncApp(options?: ProfileSyncOptions): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const dataDir = path.resolve(
    options?.dataDir ||
      process.env.PROFILE_DATA_DIR ||
      path.join(process.cwd(), 'server', 'data')
  );
  fs.mkdirSync(dataDir, { recursive: true });
  const usersFilePath = safeResolveInDir(dataDir, 'users.json');

  const usersByKey = new Map<string, StoredUserRecord>();
  const sessions = new Map<string, SessionRecord>();

  if (fs.existsSync(usersFilePath)) {
    try {
      const raw = fs.readFileSync(usersFilePath, 'utf8');
      const parsed = JSON.parse(raw) as Record<string, StoredUserRecord>;
      if (parsed && typeof parsed === 'object') {
        for (const [key, rec] of Object.entries(parsed)) {
          if (rec && typeof rec === 'object' && typeof rec.usernameKey === 'string') {
            usersByKey.set(key, rec);
          }
        }
      }
    } catch {
      // Start with empty store if corrupted
    }
  }

  let writeQueue: Promise<void> = Promise.resolve();
  const persistUsers = (): Promise<void> => {
    const serialized = JSON.stringify(Object.fromEntries(usersByKey.entries()), null, 2);
    const tmpPath = safeResolveInDir(dataDir, `users.${process.pid}.tmp`);
    writeQueue = writeQueue.then(async () => {
      await fs.promises.writeFile(tmpPath, serialized, 'utf8');
      await fs.promises.rename(tmpPath, usersFilePath);
    });
    return writeQueue;
  };

  const issueSession = (usernameKey: string): string => {
    const rawToken = crypto.randomBytes(32).toString('hex');
    sessions.set(hashToken(rawToken), {
      usernameKey,
      expiresAt: Date.now() + SESSION_TTL_MS,
    });
    return rawToken;
  };

  const revokeUserSessions = (usernameKey: string) => {
    for (const [tokenHash, session] of sessions.entries()) {
      if (session.usernameKey === usernameKey) {
        sessions.delete(tokenHash);
      }
    }
  };

  const allowedOrigins = buildAllowedOrigins(options?.allowedOrigins);

  // Strict origin handling — never wildcard '*' on authenticated API routes.
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const origin = req.headers.origin;
    if (origin) {
      const hostOrigin = req.headers.host ? `${req.protocol}://${req.headers.host}` : '';
      if (allowedOrigins.has(origin) || (hostOrigin && origin === hostOrigin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
      } else if (req.method === 'OPTIONS') {
        res.status(403).json({ error: 'Origin not permitted.' });
        return;
      }
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use('/api', express.json({ limit: '512kb' }));

  interface AuthenticatedRequest extends Request {
    authUser?: StoredUserRecord;
    authTokenHash?: string;
  }

  const requireAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const rawToken = header.slice('Bearer '.length).trim();
    if (!rawToken || rawToken.length < 16 || rawToken.length > 256) {
      res.status(401).json({ error: 'Invalid session token.' });
      return;
    }
    const tokenHash = hashToken(rawToken);
    const session = sessions.get(tokenHash);
    if (!session || session.expiresAt <= Date.now()) {
      sessions.delete(tokenHash);
      res.status(401).json({ error: 'Session expired or invalid.' });
      return;
    }
    const user = usersByKey.get(session.usernameKey);
    if (!user) {
      sessions.delete(tokenHash);
      res.status(401).json({ error: 'Account not found.' });
      return;
    }
    req.authUser = user;
    req.authTokenHash = tokenHash;
    next();
  };

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, mode: 'hybrid-sync' });
  });

  app.post('/api/auth/register', async (req: Request, res: Response) => {
    try {
      const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
      const password = req.body?.password;
      if (!isValidUsername(rawUsername)) {
        res.status(400).json({ error: 'Username must be 2–32 alphanumeric/space/dash/underscore characters.' });
        return;
      }
      if (!isValidPassword(password)) {
        res.status(400).json({ error: 'Password must be 4–128 characters.' });
        return;
      }
      const usernameKey = rawUsername.toLowerCase();
      if (usersByKey.has(usernameKey)) {
        res.status(409).json({ error: 'That cloud username is already registered.' });
        return;
      }

      const salt = crypto.randomBytes(16).toString('hex');
      const passwordHash = await scryptAsync(password, salt);
      const initialProfile = sanitizeProfilePayload(req.body?.profile);
      const now = Date.now();
      const record: StoredUserRecord = {
        username: rawUsername,
        usernameKey,
        passwordSalt: salt,
        passwordHash,
        version: initialProfile ? 1 : 0,
        profile: initialProfile,
        createdAt: now,
        updatedAt: now,
      };
      usersByKey.set(usernameKey, record);
      await persistUsers();

      const token = issueSession(usernameKey);
      res.status(201).json({
        token,
        username: record.username,
        version: record.version,
        revision: record.version,
        profile: record.profile,
        updatedAt: record.updatedAt,
      });
    } catch {
      res.status(500).json({ error: 'Failed to register cloud account.' });
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
      const password = req.body?.password;
      if (!rawUsername || !isValidPassword(password)) {
        res.status(400).json({ error: 'Username and password are required.' });
        return;
      }
      const usernameKey = rawUsername.toLowerCase();
      const record = usersByKey.get(usernameKey);
      if (!record) {
        res.status(401).json({ error: 'Invalid username or password.' });
        return;
      }
      const valid = await verifyPasswordHash(password, record.passwordSalt, record.passwordHash);
      if (!valid) {
        res.status(401).json({ error: 'Invalid username or password.' });
        return;
      }
      const token = issueSession(usernameKey);
      res.json({
        token,
        username: record.username,
        version: record.version,
        revision: record.version,
        profile: record.profile,
        updatedAt: record.updatedAt,
      });
    } catch {
      res.status(500).json({ error: 'Failed to sign in.' });
    }
  });

  app.post('/api/auth/change-password', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const oldPassword = req.body?.oldPassword;
      const newPassword = req.body?.newPassword;
      if (!isValidPassword(oldPassword) || !isValidPassword(newPassword)) {
        res.status(400).json({ error: 'Current and new passwords must be 4–128 characters.' });
        return;
      }
      const ok = await verifyPasswordHash(oldPassword, user.passwordSalt, user.passwordHash);
      if (!ok) {
        res.status(401).json({ error: 'Current password is incorrect.' });
        return;
      }
      const nextSalt = crypto.randomBytes(16).toString('hex');
      const nextHash = await scryptAsync(newPassword, nextSalt);
      user.passwordSalt = nextSalt;
      user.passwordHash = nextHash;
      user.updatedAt = Date.now();
      await persistUsers();

      revokeUserSessions(user.usernameKey);
      const token = issueSession(user.usernameKey);
      res.json({ ok: true, token, username: user.username });
    } catch {
      res.status(500).json({ error: 'Failed to change password.' });
    }
  });

  app.get('/api/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    res.json({
      username: user.username,
      version: user.version,
      revision: user.version,
      profile: user.profile,
      updatedAt: user.updatedAt,
    });
  });

  app.put('/api/profile', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const user = req.authUser!;
      const nextProfile = sanitizeProfilePayload(req.body?.profile);
      if (!nextProfile) {
        res.status(400).json({ error: 'Valid profile object is required.' });
        return;
      }
      const force = Boolean(req.body?.force);
      const rawExpected = req.body?.expectedVersion ?? req.body?.expectedRevision;
      const expectedVersion =
        typeof rawExpected === 'number' && Number.isFinite(rawExpected)
          ? Math.floor(rawExpected)
          : undefined;

      if (!force) {
        if (expectedVersion === undefined && user.version > 0) {
          res.status(409).json({
            error: 'Cloud save version conflict.',
            cloudVersion: user.version,
            cloudRevision: user.version,
            cloudProfile: user.profile,
            updatedAt: user.updatedAt,
          });
          return;
        }
        if (expectedVersion !== undefined && expectedVersion !== user.version) {
          res.status(409).json({
            error: 'Cloud save version conflict.',
            cloudVersion: user.version,
            cloudRevision: user.version,
            cloudProfile: user.profile,
            updatedAt: user.updatedAt,
          });
          return;
        }
      }

      user.version += 1;
      user.profile = nextProfile;
      user.updatedAt = Date.now();
      await persistUsers();

      res.json({
        username: user.username,
        version: user.version,
        revision: user.version,
        profile: user.profile,
        updatedAt: user.updatedAt,
      });
    } catch {
      res.status(500).json({ error: 'Failed to save cloud profile.' });
    }
  });

  return app;
}
