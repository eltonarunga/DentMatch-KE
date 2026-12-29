import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getPool } from './index.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function applySqlFile(filename: string): Promise<void> {
  const sql = fs.readFileSync(path.join(__dirname, 'sql', filename), 'utf8');
  const pool = getPool();
  await pool.query(sql);
  console.log(`[DentMatch DB] Applied ${filename}`);
}

export async function migrate(): Promise<void> {
  await applySqlFile('001_init.sql');
  await applySqlFile('002_rls.sql');
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  migrate()
    .then(async () => {
      await getPool().end();
    })
    .catch(async (err) => {
      console.error('[DentMatch DB] Migration failed:', err);
      await getPool().end();
      process.exit(1);
    });
}
