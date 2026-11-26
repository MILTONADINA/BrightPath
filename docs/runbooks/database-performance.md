# Runbook: Database Performance Issues

**Last Updated:** December 18, 2025

---

## Symptoms

- Slow page loads (>5s response times)
- Timeouts on database queries
- High database CPU/memory usage (>80%)
- User reports of "loading" screens
- Sentry alerts for slow queries

---

## Quick Check Commands

```bash
# 1. Check Supabase dashboard metrics
Open: https://app.supabase.com/project/[PROJECT_ID]/database/query-performance

# 2. View active queries
SELECT pid, now() - pg_stat_activity.query_start AS duration, query
FROM pg_stat_activity
WHERE state != 'idle'
ORDER BY duration DESC
LIMIT 10;

# 3. Check connection count
SELECT count(*) FROM pg_stat_activity;
-- Alert if > 80% of max_connections (default 100)

#4. Check table bloat
SELECT schemaname, tablename, pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size
FROM pg_tables
WHERE schemaname NOT IN ('pg_catalog', 'information_schema')
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC
LIMIT 10;
```

---

## Immediate Actions (First 10 Minutes)

### Step 1: Identify Slow Queries

```sql
-- Find queries running > 30 seconds
SELECT pid, now() - pg_stat_activity.query_start AS duration,
       usename, query
FROM pg_stat_activity
WHERE state = 'active'
  AND now() - pg_stat_activity.query_start > interval '30 seconds'
ORDER BY duration DESC;
```

**Action**: Document PID and query for investigation

### Step 2: Check for Locks

```sql
SELECT blocked_locks.pid AS blocked_pid,
       blocking_locks.pid AS blocking_pid,
       blocked_activity.usename AS blocked_user,
       blocking_activity.usename AS blocking_user,
       blocked_activity.query AS blocked_statement
FROM pg_catalog.pg_locks blocked_locks
JOIN pg_catalog.pg_stat_activity blocked_activity ON blocked_activity.pid = blocked_locks.pid
JOIN pg_catalog.pg_locks blocking_locks ON blocking_locks.locktype = blocked_locks.locktype
JOIN pg_catalog.pg_stat_activity blocking_activity ON blocking_activity.pid = blocking_locks.pid
WHERE NOT blocked_locks.granted;
```

**Action**: If locks found, consider killing blocking query (see Step 4)

### Step 3: Check Connection Pool

```bash
# Check pooler stats in Supabase dashboard
# Or query connection count
SELECT state, count(*)
FROM pg_stat_activity
GROUP BY state;
```

**Action**: If maxed out, consider scaling connection pool

### Step 4: Kill Problem Queries (Use Carefully!)

```sql
-- First, try canceling
SELECT pg_cancel_backend(PID);

-- If that doesn't work, terminate
SELECT pg_terminate_backend(PID);
```

**⚠️ WARNING**: Only terminate queries you've confirmed are safe to kill

---

## Common Causes & Solutions

### Cause 1: Missing Index

**Symptoms**: Specific query consistently slow

**Fix**:

```sql
-- Add missing index (example)
CREATE INDEX CONCURRENTLY idx_students_organization_id
ON students(organization_id);
```

**Prevention**: Review query plans quarterly

### Cause 2: Table Bloat

**Symptoms**: Large table scans, high disk usage

**Fix**:

```sql
-- Vacuum analyze (non-blocking)
VACUUM ANALYZE students;

-- If severe, full vacuum (requires maintenance window)
VACUUM FULL students;
```

**Prevention**: Enable autovacuum (should be on by default)

### Cause 3: Connection Pool Exhaustion

**Symptoms**: "Too many connections" errors

**Fix**:

- **Short-term**: Scale up Supabase plan
- **Medium-term**: Optimize long-running queries
- **Long-term**: Implement connection pooling in app

### Cause 4: N+1 Query Problem

**Symptoms**: Hundreds of similar queries

**Fix**:

- Review Sentry breadcrumbs for query patterns
- Implement proper joins or batch loading
- Fetch related data in the NestJS service/Prisma query, not a client Supabase `select` (SUPERSEDED (preflight G1.5, 2026-11-26); see the note under Cause 5)

### Cause 5: Large Results Without Pagination

**Symptoms**: Single query returning 10k+ rows

**Fix**:

> **SUPERSEDED (preflight G1.5, 2026-11-26):** the direct `supabase.from(...)` client example below is a
> retired pattern, kept only to explain the symptom. Clients never query Supabase tables, RPC, Edge Functions, Realtime or Storage directly for business data; portal reads go through `@brightpath/shared/api` and the same-origin `/api` BFF, and backend lists paginate through NestJS (at most 100 rows). Canonical: root `AGENTS.md` rule 3, `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` INV-CONTRACT-012, `docs/architecture/specs/API_DESIGN_SPEC.md` §1 and ADR-005.

```typescript
// Bad
const { data } = await supabase.from("students").select("*");

// Good
const { data } = await supabase
  .from("students")
  .select("*")
  .range(0, 99) // Paginate!
  .order("created_at", { ascending: false });
```

---

## Escalation

Escalate if:

- Issue persists > 30 minutes
- Database CPU > 90% sustained
- Unable to identify root cause
- Requires schema changes or migrations

**Escalate To**: Database Specialist / CTO

---

## Post-Resolution

1. ✅ Document root cause in incident ticket
2. ✅ Add missing indexes if applicable
3. ✅ Update query optimization if needed
4. ✅ Schedule performance review if recurring issue
5. ✅ Update monitoring thresholds if needed

---

## Prevention

- Monitor slow query logs weekly
- Review top 10 slowest queries monthly
- Maintain query plan documentation
- Run EXPLAIN ANALYZE on new complex queries
- Set up alerts for query durations > 3s
