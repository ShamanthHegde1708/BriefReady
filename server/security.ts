import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { isIP } from 'node:net';
import { dirname, resolve } from 'node:path';

export const MAX_PASSWORD_LENGTH = 256;

export function hashPassword(password: string, salt = randomBytes(16).toString('hex')) {
  const safe = password.slice(0, MAX_PASSWORD_LENGTH);
  const hash = scryptSync(safe, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  if (!password || password.length > MAX_PASSWORD_LENGTH) return false;
  try {
    const candidate = scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHash, 'hex');
    if (candidate.length !== expected.length) return false;
    return timingSafeEqual(candidate, expected);
  } catch {
    return false;
  }
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

const buckets = new Map<string, { count: number; resetAt: number }>();

/**
 * Bounded in-memory fixed-window limiter with expired-entry eviction.
 */
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  if (buckets.size > 1000) {
    for (const [k, entry] of buckets) {
      if (entry.resetAt <= now) buckets.delete(k);
    }
    if (buckets.size > 5000) {
      const oldest = buckets.keys().next().value;
      if (oldest) buckets.delete(oldest);
    }
  }
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= limit;
}

export function isValidEmail(value: string): boolean {
  if (typeof value !== 'string' || value.length > 320) return false;
  return /^[^\s@<>;"'(),\\]+@[^\s@<>;"'(),\\]+\.[a-zA-Z]{2,}$/.test(value.trim());
}

export function stripHeaderControlChars(value: string): string {
  return value.replace(/[\r\n\0]+/g, ' ').trim();
}

export function parseEmailList(value: string): string[] {
  if (typeof value !== 'string' || value.length > 4096) return [];
  return value
    .split(',')
    .map((item) => stripHeaderControlChars(item).toLowerCase())
    .filter(Boolean)
    .slice(0, 25);
}

export function isValidEmailList(value: string): boolean {
  const list = parseEmailList(value);
  return list.length > 0 && list.every((email) => isValidEmail(email));
}

export function extractSenderEmail(from: string): string {
  const cleaned = stripHeaderControlChars(from);
  const match = cleaned.match(/<([^<>]+)>$/);
  return (match ? match[1] : cleaned).trim();
}

export function isValidSenderAddress(from: string): boolean {
  if (typeof from !== 'string') return false;
  const cleaned = stripHeaderControlChars(from);
  if (!cleaned || cleaned.length > 320) return false;
  return isValidEmail(extractSenderEmail(cleaned));
}

export function cleanText(value: unknown, max = 20000): string {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

/* ----------------------------------------------------- secret encryption */

let cachedMasterKey: { keyPath: string; key: Buffer } | null = null;

function getMasterKey(): Buffer {
  const envKey = process.env.BRIEFREADY_MASTER_KEY?.trim();
  if (envKey) {
    return createHash('sha256').update(envKey).digest();
  }
  const keyPath = resolve(process.cwd(), process.env.DATA_DIR || 'server/data', '.master.key');
  if (cachedMasterKey && cachedMasterKey.keyPath === keyPath) {
    return cachedMasterKey.key;
  }
  if (existsSync(keyPath)) {
    const raw = readFileSync(keyPath, 'utf8').trim();
    if (/^[0-9a-f]{64}$/i.test(raw)) {
      const key = Buffer.from(raw, 'hex');
      cachedMasterKey = { keyPath, key };
      return key;
    }
  }
  try {
    mkdirSync(dirname(keyPath), { recursive: true });
    const fresh = randomBytes(32);
    writeFileSync(keyPath, fresh.toString('hex'), { encoding: 'utf8', mode: 0o600 });
    cachedMasterKey = { keyPath, key: fresh };
    return fresh;
  } catch {
    console.warn('[security] Could not write .master.key; set BRIEFREADY_MASTER_KEY in environment variables.');
    const fresh = randomBytes(32);
    cachedMasterKey = { keyPath, key: fresh };
    return fresh;
  }
}

export function encryptSecret(plaintext: string): string {
  if (!plaintext) return '';
  if (plaintext.startsWith('enc:v1:')) return plaintext;
  const key = getMasterKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString('base64url')}:${tag.toString('base64url')}:${ciphertext.toString('base64url')}`;
}

export function decryptSecret(stored: string | undefined | null): string {
  if (!stored) return '';
  if (!stored.startsWith('enc:v1:')) return stored;
  const parts = stored.split(':');
  if (parts.length !== 5) return '';
  try {
    const iv = Buffer.from(parts[2], 'base64url');
    const tag = Buffer.from(parts[3], 'base64url');
    const ciphertext = Buffer.from(parts[4], 'base64url');
    const decipher = createDecipheriv('aes-256-gcm', getMasterKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

/* -------------------------------------------------------- SSRF protection */

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let total = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (n < 0 || n > 255) return null;
    total = (total << 8) + n;
  }
  return total >>> 0;
}

function isPrivateIpv4(ip: string): boolean {
  const num = ipv4ToInt(ip);
  if (num === null) return true;
  const first = (num >>> 24) & 0xff;
  const second = (num >>> 16) & 0xff;
  const third = (num >>> 8) & 0xff;

  if (first === 0) return true; // 0.0.0.0/8
  if (first === 10) return true; // 10.0.0.0/8
  if (first === 100 && second >= 64 && second <= 127) return true; // 100.64.0.0/10
  if (first === 127) return true; // 127.0.0.0/8
  if (first === 169 && second === 254) return true; // 169.254.0.0/16 (cloud metadata)
  if (first === 172 && second >= 16 && second <= 31) return true; // 172.16.0.0/12
  if (first === 192 && second === 0 && (third === 0 || third === 2)) return true; // IETF / TEST-NET-1
  if (first === 192 && second === 168) return true; // 192.168.0.0/16
  if (first === 198 && (second === 18 || second === 19)) return true; // 198.18.0.0/15
  if (first === 198 && second === 51 && third === 100) return true; // TEST-NET-2
  if (first === 203 && second === 0 && third === 113) return true; // TEST-NET-3
  if (first >= 224) return true; // multicast & reserved
  return false;
}

export function isPrivateOrReservedIp(rawIp: string): boolean {
  const zoneIdx = rawIp.indexOf('%');
  const ip = (zoneIdx === -1 ? rawIp : rawIp.slice(0, zoneIdx)).toLowerCase();
  const family = isIP(ip);
  if (family === 4) return isPrivateIpv4(ip);
  if (family !== 6) return true;

  if (ip === '::' || ip === '::1') return true;
  if (ip.startsWith('::ffff:')) {
    const mapped = ip.slice(7);
    if (isIP(mapped) === 4) return isPrivateIpv4(mapped);
    const hexMatch = mapped.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hexMatch) {
      const hi = parseInt(hexMatch[1], 16);
      const lo = parseInt(hexMatch[2], 16);
      const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
      return isPrivateIpv4(ipv4);
    }
  }
  const firstSegment = ip.split(':')[0];
  const head = firstSegment ? parseInt(firstSegment, 16) : 0;
  if ((head & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
  if ((head & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
  if ((head & 0xff00) === 0xff00) return true; // ff00::/8 multicast
  return false;
}

export async function validateExternalHost(
  rawHost: string,
): Promise<{ ok: true; host: string } | { ok: false; error: string }> {
  const host = stripHeaderControlChars(rawHost).replace(/^\[|\]$/g, '').toLowerCase();
  if (!host || host.length > 253 || /[\s@/\\?#]/.test(host)) {
    return { ok: false, error: 'Enter a valid SMTP hostname (for example, smtp.gmail.com).' };
  }

  const allowPrivate = process.env.ALLOW_PRIVATE_SMTP === 'true';
  if (!allowPrivate) {
    if (
      host === 'localhost' ||
      host === 'ip6-localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.endsWith('.localdomain') ||
      host.endsWith('.arpa')
    ) {
      return { ok: false, error: 'Private or local network SMTP hosts are not allowed.' };
    }

    if (isIP(host)) {
      if (isPrivateOrReservedIp(host)) {
        return { ok: false, error: 'Private or local network IP addresses are not allowed for SMTP hosts.' };
      }
      return { ok: true, host };
    }

    if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(host)) {
      return { ok: false, error: 'Enter a valid public SMTP domain name (for example, smtp.gmail.com).' };
    }

    try {
      const addresses = await lookup(host, { all: true, verbatim: true });
      if (addresses.some((entry) => isPrivateOrReservedIp(entry.address))) {
        return { ok: false, error: 'This SMTP hostname resolves to a private or reserved network address.' };
      }
    } catch {
      return { ok: false, error: 'Could not resolve the SMTP hostname. Check the spelling and try again.' };
    }
  } else if (host.includes(':') && isIP(host) !== 6) {
    return { ok: false, error: 'Put the port number in the SMTP Port field rather than the host field.' };
  }

  return { ok: true, host };
}

/* ----------------------------------------------------- safe JSON cloning */

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function sanitizeJsonValue(value: unknown, depth = 0): unknown {
  if (depth > 6) return null;
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string') return value.slice(0, 20000);
  if (Array.isArray(value)) {
    return value.slice(0, 200).map((item) => sanitizeJsonValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    let count = 0;
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(k) || count >= 150) continue;
      out[k.slice(0, 120)] = sanitizeJsonValue(v, depth + 1);
      count += 1;
    }
    return out;
  }
  return null;
}

const SAFE_AVATAR_DATA_URL_RE = /^data:image\/(?:png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i;

/**
 * Validates raster data-URL photos uploaded for profile/business card avatars.
 * Blocks SVGs, external URLs, and oversized payloads cleanly.
 */
export function normalizeAvatarPhoto(
  raw: unknown,
): { ok: true; value: string } | { ok: false; error: string } {
  if (raw === undefined || raw === null) return { ok: true, value: '' };
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Avatar photo must be an uploaded PNG, JPEG, or WebP image.' };
  }
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: '' };
  if (trimmed.length > 260_000) {
    return { ok: false, error: 'Avatar photo is too large. Please pick an image under 190 KB after crop.' };
  }
  if (!SAFE_AVATAR_DATA_URL_RE.test(trimmed)) {
    return { ok: false, error: 'Only PNG, JPEG, or WebP images are supported for the business card photo.' };
  }
  return { ok: true, value: trimmed };
}

/**
 * Sanitizes up to 3 concise custom prompts displayed on the shareable business card.
 */
export function normalizeCardPrompts(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const cleaned = stripHeaderControlChars(cleanText(item, 90)).trim();
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
    if (out.length >= 3) break;
  }
  return out;
}
