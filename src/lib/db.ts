import "server-only";
import fs from "node:fs";
import path from "node:path";
import { config } from "./config";

// node:sqlite is built into Node >= 22.13. Loaded via getBuiltinModule so the
// bundler never tries to resolve it. Swap this module for a Postgres client
// (same SQL, see schema.sql) when scaling beyond a single node.
type Stmt = {
  get(...p: unknown[]): any;
  all(...p: unknown[]): any[];
  run(...p: unknown[]): { changes: number | bigint; lastInsertRowid: number | bigint };
};
type DB = { prepare(sql: string): Stmt; exec(sql: string): void; close(): void };

const g = globalThis as unknown as { __pressingDb?: DB };

function open(): DB {
  const { DatabaseSync } = (process as any).getBuiltinModule("node:sqlite");
  fs.mkdirSync(config.dataDir, { recursive: true });
  const db: DB = new DatabaseSync(path.join(config.dataDir, "pressing.db"));
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  const schema = fs.readFileSync(path.join(process.cwd(), "src/lib/schema.sql"), "utf8");
  migrate(db);
  db.exec(schema);
  return db;
}

/**
 * Additive migrations for databases created by earlier versions. Each entry is
 * idempotent: a column is only added when missing. (Use a proper migration tool
 * such as Drizzle/Prisma migrate when moving to Postgres.)
 */
const COLUMNS: [table: string, column: string, ddl: string][] = [
  ["artists", "country", "TEXT"], ["artists", "website", "TEXT"], ["artists", "status", "TEXT NOT NULL DEFAULT 'active'"],
  ["artists", "featured", "INTEGER NOT NULL DEFAULT 0"], ["artists", "verification", "TEXT NOT NULL DEFAULT 'none'"],
  ["artists", "onboarded", "INTEGER NOT NULL DEFAULT 0"], ["artists", "payout_method", "TEXT"], ["artists", "payout_details", "TEXT"],
  ["releases", "moderation", "TEXT NOT NULL DEFAULT 'approved'"], ["releases", "moderation_note", "TEXT"],
  ["order_items", "commission_bps", "INTEGER NOT NULL DEFAULT 1000"],
];
function migrate(db: DB) {
  for (const [t, c, ddl] of COLUMNS) {
    const exists = db.prepare(`SELECT 1 FROM sqlite_master WHERE type='table' AND name=?`).get(t);
    if (!exists) continue; // fresh DB — schema.sql creates it with the column
    const cols = db.prepare(`PRAGMA table_info(${t})`).all() as { name: string }[];
    if (!cols.some((x) => x.name === c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${ddl}`);
  }
}

export function db(): DB {
  if (!g.__pressingDb) g.__pressingDb = open();
  return g.__pressingDb;
}

// node:sqlite returns null-prototype rows; spread them into plain objects so
// they can cross the Server → Client Component boundary.
export const one = <T = any>(sql: string, ...p: unknown[]): T | undefined => {
  const r = db().prepare(sql).get(...p);
  return (r ? { ...r } : undefined) as T | undefined;
};
export const all = <T = any>(sql: string, ...p: unknown[]): T[] => db().prepare(sql).all(...p).map((r) => ({ ...r })) as T[];
export const run = (sql: string, ...p: unknown[]) => db().prepare(sql).run(...p);

export function tx<T>(fn: () => T): T {
  const d = db();
  d.exec("BEGIN IMMEDIATE");
  try {
    const r = fn();
    d.exec("COMMIT");
    return r;
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
}
