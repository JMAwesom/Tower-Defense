import type { PlayerProgress } from '../types/game';

export interface CloudMetaState {
  serverUrl: string;
  linkedUsername: string | null;
  pendingSync: boolean;
  lastSyncedAt: number | null;
}

export interface CloudSessionState extends CloudMetaState {
  authenticated: boolean;
}

export interface CloudProfileResponse {
  username: string;
  version: number;
  revision?: number;
  profile: Partial<PlayerProgress> | null;
  updatedAt?: number;
}

export class CloudConflictError extends Error {
  readonly cloudVersion: number;
  readonly cloudProfile: Partial<PlayerProgress> | null;
  readonly updatedAt?: number;

  constructor(
    message: string,
    cloudVersion: number,
    cloudProfile: Partial<PlayerProgress> | null,
    updatedAt?: number
  ) {
    super(message);
    this.name = 'CloudConflictError';
    this.cloudVersion = cloudVersion;
    this.cloudProfile = cloudProfile;
    this.updatedAt = updatedAt;
  }
}

export class CloudNetworkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CloudNetworkError';
  }
}

// Session Bearer tokens are kept strictly in JavaScript memory (never localStorage/sessionStorage).
const memoryTokens = new Map<string, string>();
const listeners = new Set<() => void>();
let activeSyncCount = 0;

const ENV_SYNC_SERVER_URL =
  typeof import.meta !== 'undefined' &&
  import.meta.env &&
  typeof import.meta.env.VITE_SYNC_SERVER_URL === 'string'
    ? import.meta.env.VITE_SYNC_SERVER_URL.trim().replace(/\/+$/, '')
    : '';

const metaKey = (profileId: string) => `gda_cloud_meta_v1_${profileId}`;

function notifyListeners() {
  for (const fn of listeners) fn();
}

export function subscribeCloudState(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function isCloudSyncing(): boolean {
  return activeSyncCount > 0;
}

function readMeta(profileId: string): CloudMetaState {
  try {
    const raw = localStorage.getItem(metaKey(profileId));
    if (!raw) {
      return { serverUrl: ENV_SYNC_SERVER_URL, linkedUsername: null, pendingSync: false, lastSyncedAt: null };
    }
    const parsed = JSON.parse(raw) as Partial<CloudMetaState>;
    const storedUrl = typeof parsed.serverUrl === 'string' ? parsed.serverUrl.trim().replace(/\/+$/, '') : '';
    return {
      serverUrl: storedUrl || ENV_SYNC_SERVER_URL,
      linkedUsername: typeof parsed.linkedUsername === 'string' ? parsed.linkedUsername : null,
      pendingSync: Boolean(parsed.pendingSync),
      lastSyncedAt: typeof parsed.lastSyncedAt === 'number' ? parsed.lastSyncedAt : null,
    };
  } catch {
    return { serverUrl: ENV_SYNC_SERVER_URL, linkedUsername: null, pendingSync: false, lastSyncedAt: null };
  }
}

function writeMeta(profileId: string, patch: Partial<CloudMetaState>) {
  const next = { ...readMeta(profileId), ...patch };
  try {
    localStorage.setItem(metaKey(profileId), JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  notifyListeners();
}

export function getCloudServerUrl(profileId: string): string {
  return readMeta(profileId).serverUrl;
}

export function setCloudServerUrl(profileId: string, serverUrl: string) {
  const cleaned = serverUrl.trim().replace(/\/+$/, '');
  writeMeta(profileId, { serverUrl: cleaned });
}

export function isPendingSync(profileId: string): boolean {
  return readMeta(profileId).pendingSync;
}

export function markPendingSync(profileId: string, pending: boolean) {
  writeMeta(profileId, { pendingSync: pending });
}

export function getCloudSessionState(profileId: string): CloudSessionState {
  const meta = readMeta(profileId);
  const token = memoryTokens.get(profileId);
  return {
    ...meta,
    authenticated: Boolean(token),
  };
}

function buildApiUrl(profileId: string, path: string): string {
  const base = readMeta(profileId).serverUrl.replace(/\/+$/, '');
  return base ? `${base}${path}` : path;
}

async function requestJson<T>(
  profileId: string,
  path: string,
  init: RequestInit = {},
  withAuth = false
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((init.headers as Record<string, string> | undefined) ?? {}),
  };
  if (withAuth) {
    const token = memoryTokens.get(profileId);
    if (!token) {
      throw new Error('Sign in to your cloud account to sync.');
    }
    headers.Authorization = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(buildApiUrl(profileId, path), { ...init, headers });
  } catch {
    throw new CloudNetworkError('Cloud server unreachable (offline).');
  }

  const text = await res.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = {};
    }
  }

  const conflictVer =
    typeof data.cloudVersion === 'number'
      ? data.cloudVersion
      : typeof data.cloudRevision === 'number'
        ? data.cloudRevision
        : undefined;
  if (res.status === 409 && typeof conflictVer === 'number') {
    throw new CloudConflictError(
      typeof data.error === 'string' ? data.error : 'Cloud save conflict.',
      conflictVer,
      (data.cloudProfile as Partial<PlayerProgress> | null) ?? null,
      typeof data.updatedAt === 'number' ? data.updatedAt : undefined
    );
  }

  if (res.status === 401 && withAuth) {
    memoryTokens.delete(profileId);
    notifyListeners();
  }

  if (!res.ok) {
    const msg =
      typeof data.error === 'string' ? data.error : `Sync request failed (${res.status}).`;
    throw new Error(msg);
  }

  return data as unknown as T;
}

export async function checkCloudHealth(profileId: string): Promise<boolean> {
  try {
    const data = await requestJson<{ ok?: boolean }>(profileId, '/api/health', { method: 'GET' });
    return Boolean(data.ok);
  } catch {
    return false;
  }
}

export async function registerCloudAccount(
  profileId: string,
  username: string,
  password: string,
  initialProfile: PlayerProgress
): Promise<CloudProfileResponse> {
  const data = await requestJson<CloudProfileResponse & { token: string }>(
    profileId,
    '/api/auth/register',
    {
      method: 'POST',
      body: JSON.stringify({ username: username.trim(), password, profile: initialProfile }),
    }
  );
  memoryTokens.set(profileId, data.token);
  writeMeta(profileId, {
    linkedUsername: data.username,
    pendingSync: false,
    lastSyncedAt: Date.now(),
  });
  return {
    username: data.username,
    version: data.version,
    profile: data.profile,
    updatedAt: data.updatedAt,
  };
}

export async function loginCloudAccount(
  profileId: string,
  username: string,
  password: string
): Promise<CloudProfileResponse> {
  const data = await requestJson<CloudProfileResponse & { token: string }>(
    profileId,
    '/api/auth/login',
    {
      method: 'POST',
      body: JSON.stringify({ username: username.trim(), password }),
    }
  );
  memoryTokens.set(profileId, data.token);
  writeMeta(profileId, {
    linkedUsername: data.username,
  });
  return {
    username: data.username,
    version: data.version,
    profile: data.profile,
    updatedAt: data.updatedAt,
  };
}

export function logoutCloudAccount(profileId: string) {
  memoryTokens.delete(profileId);
  writeMeta(profileId, {
    linkedUsername: null,
    pendingSync: false,
  });
}

export async function changeCloudPassword(
  profileId: string,
  oldPassword: string,
  newPassword: string
): Promise<void> {
  const data = await requestJson<{ ok: boolean; token: string; username: string }>(
    profileId,
    '/api/auth/change-password',
    {
      method: 'POST',
      body: JSON.stringify({ oldPassword, newPassword }),
    },
    true
  );
  if (data.token) {
    memoryTokens.set(profileId, data.token);
  }
  notifyListeners();
}

export async function fetchCloudProfile(profileId: string): Promise<CloudProfileResponse> {
  activeSyncCount += 1;
  notifyListeners();
  try {
    return await requestJson<CloudProfileResponse>(profileId, '/api/profile', { method: 'GET' }, true);
  } finally {
    activeSyncCount = Math.max(0, activeSyncCount - 1);
    notifyListeners();
  }
}

export async function pushCloudProfile(
  profileId: string,
  profile: PlayerProgress,
  expectedVersion: number | undefined,
  options?: { force?: boolean }
): Promise<CloudProfileResponse> {
  activeSyncCount += 1;
  notifyListeners();
  try {
    const data = await requestJson<CloudProfileResponse>(
      profileId,
      '/api/profile',
      {
        method: 'PUT',
        body: JSON.stringify({
          expectedVersion,
          expectedRevision: expectedVersion,
          profile,
          force: Boolean(options?.force),
        }),
      },
      true
    );
    writeMeta(profileId, {
      linkedUsername: data.username,
      pendingSync: false,
      lastSyncedAt: Date.now(),
    });
    return data;
  } finally {
    activeSyncCount = Math.max(0, activeSyncCount - 1);
    notifyListeners();
  }
}

export type CloudSyncBadgeStatus = 'synced' | 'syncing' | 'offline';

export function getCloudSyncBadgeStatus(profileId: string, isOnline: boolean): CloudSyncBadgeStatus {
  if (activeSyncCount > 0) return 'syncing';
  if (!isOnline) return 'offline';
  const session = getCloudSessionState(profileId);
  if (session.authenticated && !session.pendingSync) return 'synced';
  return 'offline';
}
