#!/usr/bin/env node
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const forbidden = [
  { name: 'Google API key', pattern: /AIza[0-9A-Za-z\-_]{20,}/ },
  {
    name: 'Daraja sandbox passkey',
    pattern: /bfb279f9aa9bdbcf158e97dd71a467cd2e0c893059b10f78e6b72ada1ed2c919/,
  },
];

const files = execSync('git ls-files', { encoding: 'utf8' })
  .split('\n')
  .map((file) => file.trim())
  .filter(Boolean)
  .filter(
    (file) =>
      !file.endsWith('package-lock.json') &&
      !file.endsWith('bun.lock') &&
      file !== 'scripts/check-secrets.mjs'
  );

const hits = [];
for (const file of files) {
  let contents = '';
  try {
    contents = readFileSync(file, 'utf8');
  } catch {
    continue;
  }
  for (const rule of forbidden) {
    if (rule.pattern.test(contents)) {
      hits.push(`${file}: ${rule.name}`);
    }
  }
}

if (hits.length > 0) {
  console.error('Secret scan failed:');
  for (const hit of hits) console.error(`- ${hit}`);
  process.exit(1);
}

console.log('Secret scan passed.');
