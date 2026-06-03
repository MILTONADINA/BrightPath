# Disaster Recovery Plan

## Backup Schedule

| Item              | Detail                                      |
|-------------------|---------------------------------------------|
| Frequency         | Daily at 2:00 AM UTC                        |
| Method            | `pg_dump` via GitHub Actions                |
| Storage           | GitHub Actions artifacts                    |
| Retention         | 30 days                                     |
| Format            | Gzipped plain SQL (`brightpath-backup-YYYY-MM-DD.sql.gz`) |
| Workflow          | `.github/workflows/backup-database.yml`     |
| Manual trigger    | Yes (workflow_dispatch)                     |

## Required Secrets

| Secret          | Description                                  |
|-----------------|----------------------------------------------|
| `DATABASE_URL`  | Supabase PostgreSQL connection string (pooler or direct) |

Set this in **Settings > Secrets and variables > Actions** in the GitHub repository.

## How to Restore from Backup

### 1. Download the backup artifact

From the GitHub Actions UI:

1. Go to **Actions > Database Backup** workflow
2. Select the run for the desired date
3. Download the `db-backup-YYYY-MM-DD` artifact (ZIP containing the `.sql.gz` file)
4. Unzip the downloaded archive

Or use the GitHub CLI:

```bash
# List recent backup runs
gh run list --workflow=backup-database.yml --limit=10

# Download artifact from a specific run
gh run download <run-id> --name db-backup-YYYY-MM-DD
```

### 2. Decompress the backup

```bash
gunzip brightpath-backup-YYYY-MM-DD.sql.gz
```

### 3. Restore to the target database

```bash
# Restore to Supabase (or any PostgreSQL instance)
psql "$DATABASE_URL" < brightpath-backup-YYYY-MM-DD.sql
```

The dump uses `--clean --if-exists`, so it will drop and recreate objects. This means you can restore into an existing database without manual cleanup.

### 4. Verify the restore

```bash
# Connect and spot-check key tables
psql "$DATABASE_URL" -c "SELECT count(*) FROM tenants;"
psql "$DATABASE_URL" -c "SELECT count(*) FROM users;"
psql "$DATABASE_URL" -c "SELECT count(*) FROM students;"
```

Confirm row counts are consistent with expectations for the backup date.

## Quarterly Restore Test Procedure

Perform this test every quarter (January, April, July, October) to verify backups are usable.

### Steps

1. **Provision a test database.** Create a new Supabase project or a local PostgreSQL instance. Do not restore into production.

2. **Download the latest backup** from GitHub Actions artifacts.

3. **Restore the backup** into the test database:
   ```bash
   gunzip brightpath-backup-YYYY-MM-DD.sql.gz
   psql "$TEST_DATABASE_URL" < brightpath-backup-YYYY-MM-DD.sql
   ```

4. **Validate data integrity:**
   - Confirm all expected tables exist
   - Spot-check row counts against production
   - Verify RLS policies are present on tenant-scoped tables
   - Run a sample query for each major domain (tenants, users, students, payments)

5. **Run the backend test suite** against the restored database (optional but recommended):
   ```bash
   DATABASE_URL="$TEST_DATABASE_URL" pnpm --filter backend test
   ```

6. **Record the result.** Log the date, backup file used, pass/fail, and any issues in the team's incident log or project board.

7. **Tear down the test database** after verification.

### Quarterly schedule

| Quarter | Month   | Target completion |
|---------|---------|-------------------|
| Q1      | January | January 31        |
| Q2      | April   | April 30          |
| Q3      | July    | July 31           |
| Q4      | October | October 31        |

## Retention Policy

- **GitHub Actions artifacts:** 30-day retention (automatic expiry)
- **Supabase built-in backups:** Depend on your Supabase plan (Pro plan includes 7-day point-in-time recovery)
- **Recommendation:** For long-term archival beyond 30 days, download and store backups in a separate storage provider (e.g., S3, GCS, or Backblaze B2)

## Supabase-Specific Notes

- **Point-in-time recovery (PITR):** Available on Supabase Pro and Enterprise plans. This supplements but does not replace the `pg_dump` backups, which are portable and plan-independent.
- **Connection string:** Use the **direct connection** string (not the pooler) for `pg_dump`. The pooler (PgBouncer) does not support the extended query protocol needed by `pg_dump`. Find this under **Settings > Database > Connection string > URI** in the Supabase dashboard.
- **Supabase managed backups:** Supabase runs its own daily backups, but these are not downloadable on all plans. The GitHub Actions workflow gives you portable, self-managed backups regardless of plan tier.
- **Schema ownership:** The dump uses `--no-owner --no-privileges` so it can be restored to any PostgreSQL instance without Supabase-specific role issues.
- **Extensions:** If your database uses Supabase-specific extensions (e.g., `pg_graphql`, `pgsodium`), ensure the target restore environment has them installed, or expect those parts of the restore to fail gracefully.
