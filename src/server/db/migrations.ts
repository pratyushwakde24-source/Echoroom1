import fs from 'fs';
import path from 'path';
import { getPool, withTransaction } from './pool.ts';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'db', 'migrations');

export interface MigrationResult {
  applied: string[];
  skipped: string[];
}

/**
 * Applies version-controlled SQL migrations in lexical order inside transactions.
 * Safe to re-run repeatedly; tracks applied versions in `schema_migrations`.
 */
export async function runMigrations(): Promise<MigrationResult> {
  const pool = getPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(80) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  const appliedRows = await pool.query<{ version: string }>('SELECT version FROM schema_migrations');
  const alreadyApplied = new Set(appliedRows.rows.map((r) => r.version));

  const files = fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const applied: string[] = [];
  const skipped: string[] = [];

  for (const file of files) {
    const version = path.basename(file, '.sql');
    if (alreadyApplied.has(version)) {
      skipped.push(version);
      continue;
    }

    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf-8');
    await withTransaction(async (client) => {
      await client.query(sql);
      await client.query(
        'INSERT INTO schema_migrations (version) VALUES ($1) ON CONFLICT (version) DO NOTHING',
        [version],
      );
    });
    applied.push(version);
  }

  return { applied, skipped };
}
