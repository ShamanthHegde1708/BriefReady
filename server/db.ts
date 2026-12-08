import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { Pool } from 'pg';

export interface UserMailConfig {
  provider: 'smtp' | 'resend';
  from: string;
  smtpHost?: string;
  smtpPort?: number;
  smtpSecure?: boolean;
  smtpUser?: string;
  smtpPass?: string;
  resendApiKey?: string;
  updatedAt: string;
}

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  phone?: string;
  github?: string;
  linkedin?: string;
  portfolio?: string;
  portfolioName?: string;
  twoFactorEnabled?: boolean;
  passwordHash: string;
  salt: string;
  createdAt: string;
  mailConfig?: UserMailConfig | null;
}

export interface TwoFactorChallengeRecord {
  tokenHash: string;
  userId: string;
  codeHash: string;
  remember: boolean;
  attempts: number;
  expiresAt: string;
}

export interface SessionRecord {
  tokenHash: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
  persistent?: boolean;
}

export interface DeleteChallengeRecord {
  tokenHash: string;
  userId: string;
  codeHash: string;
  attempts: number;
  expiresAt: string;
}

export interface ResetRecord {
  tokenHash: string;
  userId: string;
  expiresAt: string;
}

export interface BriefRecord {
  id: string;
  userId: string;
  title: string;
  originalRequest: string;
  analysis: unknown;
  briefSections: unknown;
  deliverables: unknown;
  pendingDeliverables: unknown;
  questions: unknown;
  status: 'draft' | 'in_review' | 'ready' | 'sent';
  createdAt: string;
  updatedAt: string;
}

export interface EmailRecord {
  id: string;
  userId: string;
  briefId: string | null;
  projectTitle: string;
  from: string;
  to: string;
  cc: string;
  bcc: string;
  clientName: string;
  subject: string;
  body: string;
  tone: string;
  length: string;
  attachBrief: boolean;
  status: 'draft' | 'sent' | 'failed';
  sentAt: string | null;
  providerId: string | null;
  lastError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DbShape {
  users: UserRecord[];
  sessions: SessionRecord[];
  resets: ResetRecord[];
  twoFactorChallenges: TwoFactorChallengeRecord[];
  deleteChallenges: DeleteChallengeRecord[];
  briefs: BriefRecord[];
  emails: EmailRecord[];
}

const emptyDb = (): DbShape => ({
  users: [],
  sessions: [],
  resets: [],
  twoFactorChallenges: [],
  deleteChallenges: [],
  briefs: [],
  emails: [],
});

function normalizeDbShape(parsed: Partial<DbShape> | null | undefined): DbShape {
  return {
    users: Array.isArray(parsed?.users) ? parsed.users : [],
    sessions: Array.isArray(parsed?.sessions) ? parsed.sessions : [],
    resets: Array.isArray(parsed?.resets) ? parsed.resets : [],
    twoFactorChallenges: Array.isArray(parsed?.twoFactorChallenges) ? parsed.twoFactorChallenges : [],
    deleteChallenges: Array.isArray(parsed?.deleteChallenges) ? parsed.deleteChallenges : [],
    briefs: Array.isArray(parsed?.briefs) ? parsed.briefs : [],
    emails: Array.isArray(parsed?.emails) ? parsed.emails : [],
  };
}

let cache: DbShape | null = null;
let cachePath: string | null = null;

function databaseUrl(): string | undefined {
  const url = process.env.DATABASE_URL?.trim();
  return url ? url : undefined;
}

function dbPath(): string {
  return resolve(process.cwd(), process.env.DATA_DIR || 'server/data', 'briefready.json');
}

/* ----------------------------------------------------- JSON file backend */

function readJson(): DbShape {
  const path = dbPath();
  if (cache && cachePath === path) return cache;
  try {
    if (!existsSync(path)) {
      cache = emptyDb();
      cachePath = path;
      return cache;
    }
    const parsed = JSON.parse(readFileSync(path, 'utf8')) as Partial<DbShape>;
    cache = normalizeDbShape(parsed);
    cachePath = path;
  } catch (error) {
    console.error('[db] Could not read database, starting empty in memory.', error);
    cache = emptyDb();
    cachePath = path;
  }
  return cache;
}

function persistJson(): void {
  if (!cache) return;
  const path = dbPath();
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(cache, null, 2), { encoding: 'utf8', mode: 0o600 });
  renameSync(tmp, path);
  cachePath = path;
}

/* ----------------------------------------------------- Postgres backend */

let pool: Pool | null = null;
let poolUrl: string | null = null;
let schemaReadyUrl: string | null = null;
let schemaPromise: Promise<void> | null = null;

function shouldUseSsl(connectionString: string): boolean {
  const lower = connectionString.toLowerCase();
  if (lower.includes('sslmode=disable')) return false;
  if (lower.includes('localhost') || lower.includes('127.0.0.1')) return false;
  return true;
}

function getPool(connectionString: string): Pool {
  if (pool && poolUrl === connectionString) return pool;
  if (pool) {
    void pool.end().catch(() => {});
  }
  pool = new Pool({
    connectionString,
    max: 3,
    ssl: shouldUseSsl(connectionString) ? { rejectUnauthorized: false } : undefined,
  });
  poolUrl = connectionString;
  schemaReadyUrl = null;
  schemaPromise = null;
  return pool;
}

async function ensureSchema(connectionString: string): Promise<Pool> {
  const activePool = getPool(connectionString);
  if (schemaReadyUrl === connectionString) return activePool;
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await activePool.query(`
        CREATE TABLE IF NOT EXISTS briefready_state (
          id TEXT PRIMARY KEY,
          data JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
      await activePool.query(
        `INSERT INTO briefready_state (id, data) VALUES ('main', $1::jsonb) ON CONFLICT (id) DO NOTHING`,
        [JSON.stringify(emptyDb())],
      );
      schemaReadyUrl = connectionString;
    })().catch((err) => {
      schemaPromise = null;
      throw err;
    });
  }
  await schemaPromise;
  return activePool;
}

/* ----------------------------------------------------- public API */

/**
 * Syncs in-memory state from Postgres when DATABASE_URL is configured, or from
 * the local JSON store otherwise. Called before handling API requests.
 */
export async function syncDb(): Promise<DbShape> {
  const url = databaseUrl();
  if (!url) {
    return readJson();
  }
  const activePool = await ensureSchema(url);
  const res = await activePool.query<{ data: Partial<DbShape> }>(
    `SELECT data FROM briefready_state WHERE id = 'main'`,
  );
  cache = normalizeDbShape(res.rows[0]?.data);
  cachePath = url;
  return cache;
}

export function db(): DbShape {
  if (databaseUrl()) {
    return cache ?? emptyDb();
  }
  return readJson();
}

export function persist(): void {
  if (!databaseUrl()) {
    persistJson();
  }
}

export async function mutate<T>(fn: (state: DbShape) => T): Promise<T> {
  const url = databaseUrl();
  if (!url) {
    const state = readJson();
    const result = fn(state);
    persistJson();
    return result;
  }

  const activePool = await ensureSchema(url);
  const client = await activePool.connect();
  try {
    await client.query('BEGIN');
    const res = await client.query<{ data: Partial<DbShape> }>(
      `SELECT data FROM briefready_state WHERE id = 'main' FOR UPDATE`,
    );
    const state = normalizeDbShape(res.rows[0]?.data);
    const result = fn(state);
    await client.query(
      `UPDATE briefready_state SET data = $1::jsonb, updated_at = NOW() WHERE id = 'main'`,
      [JSON.stringify(state)],
    );
    await client.query('COMMIT');
    cache = state;
    cachePath = url;
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export function newId(prefix: string): string {
  return `${prefix}_${randomBytes(8).toString('hex')}`;
}
