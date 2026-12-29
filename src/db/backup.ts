import 'dotenv/config';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required for database backup.`);
  return value;
}

export function backupDatabase(outputDir = '.data/backups'): Promise<string> {
  fs.mkdirSync(outputDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outputPath = path.join(outputDir, `dentmatch-${stamp}.sql`);
  const databaseUrl = process.env['DATABASE_URL']?.trim();

  const args = databaseUrl
    ? ['--dbname', databaseUrl, '--no-owner', '--format=plain', '--file', outputPath]
    : [
        '--host',
        requireEnv('SQL_HOST'),
        '--username',
        requireEnv('SQL_USER'),
        '--dbname',
        requireEnv('SQL_DB_NAME'),
        '--no-owner',
        '--format=plain',
        '--file',
        outputPath,
      ];

  return new Promise((resolve, reject) => {
    const child = spawn('pg_dump', args, {
      env: {
        ...process.env,
        PGPASSWORD: process.env['SQL_PASSWORD'] || process.env['PGPASSWORD'] || '',
      },
      stdio: 'inherit',
    });
    child.on('exit', (code) => {
      if (code === 0) resolve(outputPath);
      else reject(new Error(`pg_dump exited with code ${code}`));
    });
  });
}

const isDirectRun = process.argv[1]?.includes('backup.ts');
if (isDirectRun) {
  backupDatabase()
    .then((file) => {
      console.log(`[DentMatch DB] Backup written to ${file}`);
    })
    .catch((err) => {
      console.error('[DentMatch DB] Backup failed:', err);
      process.exit(1);
    });
}
