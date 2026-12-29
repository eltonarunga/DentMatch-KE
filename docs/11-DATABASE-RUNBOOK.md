# Database backup, migrate, and rollback

Use this runbook for any production schema or RLS change.

## Required credentials

- `DATABASE_URL`, or `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, and `SQL_DB_NAME`
- `pg_dump` and `psql` on the operator machine

If those values are missing, stop. Do not guess a production connection string.

## 1. Backup / export

```bash
npm run db:backup
```

This writes a plain SQL dump under `.data/backups/`. Copy the dump off the app host before migrating.

Equivalent manual command:

```bash
pg_dump --dbname "$DATABASE_URL" --no-owner --format=plain --file "dentmatch-backup.sql"
```

## 2. Apply migrations

```bash
npm run db:migrate
```

The SQL files are re-runnable. They create missing tables, indexes, and RLS policies.

## 3. Verify

```bash
psql "$DATABASE_URL" -c "\dt"
psql "$DATABASE_URL" -c "SELECT COUNT(*) FROM jobs;"
npm test
```

Confirm:
- New tables exist
- RLS is enabled (`relrowsecurity` and `relforcerowsecurity`)
- Synthetic or existing row counts did not drop unexpectedly

## 4. Rollback

If verification fails:

1. Stop writes to the API.
2. Restore the dump taken in step 1:

```bash
psql "$DATABASE_URL" -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"
psql "$DATABASE_URL" -f dentmatch-backup.sql
```

3. Re-check `/api/health` and a read of dentists, jobs, and offers.
4. Record the failed migration filename, dump path, and restore time in the incident notes.

Do not seed synthetic data into production.
