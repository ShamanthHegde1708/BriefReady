import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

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
  passwordHash: string;
  salt: string;
  createdAt: string;
  mailConfig?: UserMailConfig | null;
}

export interface SessionRecord {
  tokenHash: string;
  userId: string;
  createdAt: string;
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

interface DbShape {
  users: UserRecord[];
  sessions: SessionRecord[];
  resets: ResetRecord[];
  briefs: BriefRecord[];
  emails: EmailRecord[];
}

const DB_PATH = resolve(process.cwd(), process.env.DATA_DIR || 'server/data', 'briefready.json');

const emptyDb = (): DbShape => ({
  users: [],
  sessions: [],
  resets: [],
  briefs: [],
  emails: [],
});

let cache: DbShape | null = null;

function read(): DbShape {
  if (cache) return cache;
  try {
    if (!existsSync(DB_PATH)) {
      cache = emptyDb();
      return cache;
    }
    const parsed = JSON.parse(readFileSync(DB_PATH, 'utf8')) as Partial<DbShape>;
    cache = {
      users: parsed.users ?? [],
      sessions: parsed.sessions ?? [],
      resets: parsed.resets ?? [],
      briefs: parsed.briefs ?? [],
      emails: parsed.emails ?? [],
    };
  } catch (error) {
    console.error('[db] Could not read database, starting empty in memory.', error);
    cache = emptyDb();
  }
  return cache;
}

export function db(): DbShape {
  return read();
}

export function persist(): void {
  if (!cache) return;
  mkdirSync(dirname(DB_PATH), { recursive: true });
  const tmp = `${DB_PATH}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(cache, null, 2), { encoding: 'utf8', mode: 0o600 });
  renameSync(tmp, DB_PATH);
}

export function mutate<T>(fn: (state: DbShape) => T): T {
  const state = read();
  const result = fn(state);
  persist();
  return result;
}

export function newId(prefix: string): string {
  return `${prefix}_${randomBytes(8).toString('hex')}`;
}
