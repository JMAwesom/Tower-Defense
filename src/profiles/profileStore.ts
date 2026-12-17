// Local profiles: username, salted SHA-256 password, and an isolated progress key per profile.
export const RECOVERY_QUESTIONS = [
  'What was the name of your first pet?',
  'In what city were you born?',
  'What was your childhood nickname?',
  'What was your first video game console?',
  'What is the name of your favourite teacher?',
] as const;

export interface ProfileEntry {
  id: string;
  username: string;
  salt: string;
  hash: string;
  createdAt: number;
  // Password recovery: a question plus a salted hash of the normalised answer.
  recovery?: { question: string; salt: string; hash: string };
}

const INDEX_KEY = 'gda_profiles_v1';
const ACTIVE_KEY = 'gda_active_profile_v1';
// Pre-profile save key. Its contents move into the first profile created on this device.
export const LEGACY_PROGRESS_KEY = 'gda_tactical_tdx_progress_v2';

export const progressKey = (id: string) => `gda_profile_${id}`;

// ---- SHA-256 (Web Crypto, with a pure-JS fallback for insecure contexts) ----

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);
const H0 = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];

const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

export function sha256Fallback(data: Uint8Array): string {
  const bitLen = data.length * 8;
  const padded = (data.length + 9 + 63) & ~63;
  const buf = new Uint8Array(padded);
  buf.set(data);
  buf[data.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(padded - 4, bitLen >>> 0);
  view.setUint32(padded - 8, Math.floor(bitLen / 4294967296));

  const H = new Uint32Array(H0);
  const W = new Uint32Array(64);
  for (let off = 0; off < padded; off += 64) {
    for (let i = 0; i < 16; i++) W[i] = view.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = W[i - 16] + s0 + W[i - 7] + s1;
    }
    let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  return Array.from(H, (v) => v.toString(16).padStart(8, '0')).join('');
}

export async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  if (globalThis.crypto?.subtle) {
    try {
      const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
      return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
    } catch {
      // Fall through to the JS implementation (e.g. insecure context)
    }
  }
  return sha256Fallback(bytes);
}

function randomSalt(): string {
  const bytes = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

const saltedHash = (salt: string, password: string) => sha256Hex(`${salt}:${password}`);

// ---- storage ----

export function listProfiles(): ProfileEntry[] {
  try {
    const raw = localStorage.getItem(INDEX_KEY);
    return raw ? (JSON.parse(raw) as ProfileEntry[]) : [];
  } catch {
    return [];
  }
}

function saveProfiles(list: ProfileEntry[]) {
  try {
    localStorage.setItem(INDEX_KEY, JSON.stringify(list));
  } catch {
    // Storage full or blocked
  }
}

export function getActiveProfileId(): string | null {
  try {
    const id = localStorage.getItem(ACTIVE_KEY);
    return id && listProfiles().some((p) => p.id === id) ? id : null;
  } catch {
    return null;
  }
}

export function setActiveProfileId(id: string | null) {
  try {
    if (id) localStorage.setItem(ACTIVE_KEY, id);
    else localStorage.removeItem(ACTIVE_KEY);
  } catch {
    // Ignore
  }
}

export function hasLegacyProgress(): boolean {
  try {
    return localStorage.getItem(LEGACY_PROGRESS_KEY) !== null;
  } catch {
    return false;
  }
}

export type ProfileResult = { ok: true; id: string } | { ok: false; error: string };

const normAnswer = (a: string) => a.trim().toLowerCase().replace(/\s+/g, ' ');

export function recoveryQuestionFor(id: string): string | null {
  return listProfiles().find((p) => p.id === id)?.recovery?.question ?? null;
}

export async function createProfile(
  username: string,
  password: string,
  question: string,
  answer: string
): Promise<ProfileResult> {
  const name = username.trim();
  if (name.length < 2 || name.length > 16) return { ok: false, error: 'Username must be 2–16 characters.' };
  if (password.length < 4) return { ok: false, error: 'Password must be at least 4 characters.' };
  if (!(RECOVERY_QUESTIONS as readonly string[]).includes(question)) return { ok: false, error: 'Pick a recovery question.' };
  if (normAnswer(answer).length < 2) return { ok: false, error: 'Recovery answer must be at least 2 characters.' };
  const list = listProfiles();
  if (list.some((p) => p.username.toLowerCase() === name.toLowerCase())) {
    return { ok: false, error: 'That username is already taken on this device.' };
  }
  const id = `p_${Date.now().toString(36)}_${randomSalt().slice(0, 6)}`;
  const salt = randomSalt();
  const hash = await saltedHash(salt, password);
  // The first profile on a device inherits the pre-profile progress, if any.
  if (list.length === 0 && hasLegacyProgress()) {
    try {
      const legacy = localStorage.getItem(LEGACY_PROGRESS_KEY);
      if (legacy) localStorage.setItem(progressKey(id), legacy);
    } catch {
      // Ignore
    }
  }
  const recSalt = randomSalt();
  const recHash = await saltedHash(recSalt, normAnswer(answer));
  saveProfiles([
    ...list,
    { id, username: name, salt, hash, createdAt: Date.now(), recovery: { question, salt: recSalt, hash: recHash } },
  ]);
  return { ok: true, id };
}

export async function checkPassword(id: string, password: string): Promise<boolean> {
  const p = listProfiles().find((x) => x.id === id);
  if (!p) return false;
  return (await saltedHash(p.salt, password)) === p.hash;
}

export async function changePassword(id: string, oldPw: string, newPw: string): Promise<ProfileResult> {
  if (newPw.length < 4) return { ok: false, error: 'New password must be at least 4 characters.' };
  if (!(await checkPassword(id, oldPw))) return { ok: false, error: 'Current password is wrong.' };
  const list = listProfiles();
  const salt = randomSalt();
  const hash = await saltedHash(salt, newPw);
  saveProfiles(list.map((p) => (p.id === id ? { ...p, salt, hash } : p)));
  return { ok: true, id };
}

export async function deleteProfile(id: string, password: string): Promise<ProfileResult> {
  if (!(await checkPassword(id, password))) return { ok: false, error: 'Password is wrong.' };
  saveProfiles(listProfiles().filter((p) => p.id !== id));
  try {
    localStorage.removeItem(progressKey(id));
  } catch {
    // Ignore
  }
  if (getActiveProfileId() === id) setActiveProfileId(null);
  return { ok: true, id };
}

/** Resets the password after the recovery answer matches. */
export async function resetPasswordWithAnswer(id: string, answer: string, newPw: string): Promise<ProfileResult> {
  const p = listProfiles().find((x) => x.id === id);
  if (!p) return { ok: false, error: 'Profile not found.' };
  if (!p.recovery) return { ok: false, error: 'This profile has no recovery question (created before recovery was added).' };
  if (newPw.length < 4) return { ok: false, error: 'New password must be at least 4 characters.' };
  if ((await saltedHash(p.recovery.salt, normAnswer(answer))) !== p.recovery.hash) {
    return { ok: false, error: 'Recovery answer is wrong.' };
  }
  const salt = randomSalt();
  const hash = await saltedHash(salt, newPw);
  saveProfiles(listProfiles().map((x) => (x.id === id ? { ...x, salt, hash } : x)));
  return { ok: true, id };
}

