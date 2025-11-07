# Database Optimization Guide

**Database:** PostgreSQL 15+ (Supabase)
**Target:** All queries <100ms average
**Date:** November 7, 2025

---

## Index Strategy

### Newly Added Indexes

**Migration:** `20251107120000_performance_indexes.sql`

**Total Indexes Added:** 40+

**Categories:**
1. **Single Column** - Fast lookups (admission_number, status, etc.)
2. **Composite** - Multi-column queries (tenant_id + school_id + status)
3. **Partial** - Filtered indexes for specific conditions
4. **Covering** - Include frequently accessed columns

---

## Query Optimization Guidelines

### 1. Avoid SELECT *

**❌ Bad:**
```sql
SELECT * FROM students WHERE tenant_id = 'tenant1';
```

**✅ Good:**
```sql
SELECT id, first_name, last_name, admission_number, status
FROM students
WHERE tenant_id = 'tenant1';
```

**Impact:** Reduces data transfer and memory usage

### 2. Use Proper Filtering

**❌ Bad:**
```sql
SELECT * FROM grades WHERE student_id = 'student1';
-- Then filter in application: grades.filter(g => g.status === 'released')
```

**✅ Good:**
```sql
SELECT * FROM grades
WHERE student_id = 'student1' AND status = 'principal_released';
```

**Impact:** Database does the filtering (faster, less data transfer)

### 3. Prevent N+1 Queries

**❌ Bad:**
```typescript
// Fetch students
const students = await supabase.from('students').select('*');

// For each student, fetch grades (N+1 queries!)
for (const student of students.data) {
  const grades = await supabase
    .from('grades')
    .select('*')
    .eq('student_id', student.id);
}
```

**✅ Good:**
```typescript
// Single query with join
const { data } = await supabase
  .from('students')
  .select(`
    *,
    grades (*)
  `)
  .eq('tenant_id', tenantId);
```

**Impact:** Reduces queries from N+1 to 1

### 4. Use Pagination

**❌ Bad:**
```typescript
// Fetch all students (could be thousands)
const { data } = await supabase
  .from('students')
  .select('*')
  .eq('tenant_id', tenantId);
```

**✅ Good:**
```typescript
// Fetch page by page
const { data } = await supabase
  .from('students')
  .select('*')
  .eq('tenant_id', tenantId)
  .range(0, 19); // First 20 records
```

**Impact:** Faster initial load, less memory

### 5. Use Appropriate Indexes

**Check Index Usage:**
```sql
-- Find slow queries
SELECT query, mean_exec_time, calls
FROM pg_stat_statements
WHERE mean_exec_time > 100
ORDER BY mean_exec_time DESC
LIMIT 20;

-- Check if index is being used
EXPLAIN ANALYZE
SELECT * FROM students WHERE tenant_id = 'tenant1';
```

---

## Common Query Patterns

### Student Queries

**Get student with grades:**
```typescript
const { data } = await supabase
  .from('students')
  .select(`
    id,
    first_name,
    last_name,
    admission_number,
    grades!inner (
      score,
      assessment_id,
      status
    )
  `)
  .eq('id', studentId)
  .eq('grades.status', 'principal_released')
  .single();
```
**Index Used:** `idx_grades_released`

**Search students by name:**
```typescript
const { data } = await supabase
  .from('students')
  .select('id, first_name, last_name, admission_number')
  .eq('tenant_id', tenantId)
  .or(`first_name.ilike.%${search}%,last_name.ilike.%${search}%`);
```
**Index Used:** `idx_students_full_name_lower`

### Fee Queries

**Get unpaid invoices:**
```typescript
const { data } = await supabase
  .from('invoices')
  .select('*')
  .eq('tenant_id', tenantId)
  .in('status', ['pending', 'partial'])
  .order('due_date', { ascending: true });
```
**Index Used:** `idx_invoices_unpaid`

**Payment reconciliation:**
```typescript
const { data } = await supabase
  .from('payments')
  .select('*')
  .eq('tenant_id', tenantId)
  .gte('created_at', startDate)
  .lte('created_at', endDate)
  .order('created_at', { ascending: false });
```
**Index Used:** `idx_payments_recent`

### Grade Queries

**Get grades for release:**
```typescript
const { data } = await supabase
  .from('grades')
  .select(`
    *,
    students (first_name, last_name)
  `)
  .eq('assessment_id', assessmentId)
  .eq('status', 'exam_verified');
```
**Index Used:** `idx_grades_verification_status`

---

## Query Performance Monitoring

### Enable pg_stat_statements

```sql
-- Check if enabled
SELECT * FROM pg_extension WHERE extname = 'pg_stat_statements';

-- Enable if not (requires superuser)
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
```

### Monitor Slow Queries

```sql
-- Top 10 slowest queries
SELECT
  substring(query, 1, 50) AS short_query,
  round(mean_exec_time::numeric, 2) AS avg_time_ms,
  calls,
  round(total_exec_time::numeric, 2) AS total_time_ms
FROM pg_stat_statements
WHERE query NOT LIKE '%pg_stat_statements%'
ORDER BY mean_exec_time DESC
LIMIT 10;
```

### Index Usage Statistics

```sql
-- Find unused indexes (candidates for removal)
SELECT
  schemaname,
  tablename,
  indexname,
  idx_scan,
  idx_tup_read,
  idx_tup_fetch
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
  AND idx_scan = 0
ORDER BY pg_relation_size(indexrelid) DESC;

-- Most used indexes
SELECT
  schemaname,
  tablename,
  indexname,
  idx_scan,
  idx_tup_read
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
  AND idx_scan > 0
ORDER BY idx_scan DESC
LIMIT 20;
```

---

## Connection Pool Optimization

### Current Configuration

**Supabase Connection Pooler:**
- **Mode:** Transaction mode (recommended for serverless)
- **Max Connections:** 15 (free tier) / 60 (pro tier)
- **Pool Timeout:** 10 seconds

### Best Practices

**Frontend (React Query):**
```typescript
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 10 * 60 * 1000, // 10 minutes (formerly cacheTime)
      refetchOnWindowFocus: false, // Reduce unnecessary queries
    },
  },
});
```

**Edge Functions:**
```typescript
// Reuse Supabase client
const supabase = createClient(
  Deno.env.get('SUPABASE_URL'),
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
);

// Use single query instead of multiple
const { data } = await supabase
  .from('students')
  .select('*, grades(*), attendance(*)')
  .eq('id', studentId);
```

---

## Query Caching Strategy

### Application-Level Caching

**TanStack Query (React Query):**
- **Default stale time:** 5 minutes
- **Cache time:** 10 minutes
- **Refetch on window focus:** Disabled

**When to Refetch:**
- After mutations (invalidate queries)
- On user action (explicit refresh)
- On interval for real-time data (30-60 seconds)

### Database-Level Caching

**PostgreSQL Query Cache:**
- Automatic for repeated queries
- Shared across connections
- Invalidated on data changes

**Materialized Views:**
```sql
-- For expensive analytics queries
CREATE MATERIALIZED VIEW student_performance_summary AS
SELECT
  s.id,
  s.first_name,
  s.last_name,
  AVG(g.score) AS average_score,
  COUNT(g.id) AS total_assessments
FROM students s
LEFT JOIN grades g ON g.student_id = s.id
WHERE g.status = 'principal_released'
GROUP BY s.id, s.first_name, s.last_name;

-- Refresh periodically
REFRESH MATERIALIZED VIEW student_performance_summary;
```

---

## Database Maintenance

### Regular Maintenance Tasks

**Daily (Automated):**
```sql
-- Analyze for query planner
ANALYZE;
```

**Weekly:**
```sql
-- Vacuum to reclaim space
VACUUM ANALYZE;
```

**Monthly:**
```sql
-- Full vacuum (during maintenance window)
VACUUM FULL ANALYZE;

-- Reindex if needed
REINDEX DATABASE schoolhub;
```

**Quarterly:**
```sql
-- Review and remove unused indexes
-- Check pg_stat_user_indexes for idx_scan = 0

-- Archive old data
-- Move old academic years to archive tables
```

### Monitoring Scripts

**Check Database Size:**
```sql
SELECT
  pg_size_pretty(pg_database_size(current_database())) AS database_size;
```

**Check Table Sizes:**
```sql
SELECT
  schemaname,
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS total_size,
  pg_size_pretty(pg_relation_size(schemaname||'.'||tablename)) AS table_size,
  pg_size_pretty(pg_indexes_size(schemaname||'.'||tablename)) AS indexes_size
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC
LIMIT 10;
```

**Check Connection Count:**
```sql
SELECT COUNT(*) AS connection_count
FROM pg_stat_activity
WHERE datname = current_database();
```

---

## Performance Targets

### Query Performance

| Query Type | Target | Threshold | Action if Exceeded |
|------------|--------|-----------|-------------------|
| Simple lookup | <10ms | 50ms | Add index |
| Join query | <50ms | 200ms | Optimize join |
| Aggregation | <100ms | 500ms | Consider materialized view |
| Report generation | <500ms | 2s | Use background job |

### Database Metrics

| Metric | Target | Threshold |
|--------|--------|-----------|
| Cache hit rate | >99% | 95% |
| Connection utilization | <70% | 90% |
| Transaction rate | <100/sec | 200/sec |
| Query queue time | <10ms | 50ms |

---

## Troubleshooting

### Slow Query Diagnosis

**Step 1: Identify the query**
```sql
SELECT query, mean_exec_time, calls
FROM pg_stat_statements
WHERE query LIKE '%students%'
ORDER BY mean_exec_time DESC;
```

**Step 2: Explain query plan**
```sql
EXPLAIN ANALYZE
SELECT * FROM students WHERE tenant_id = 'tenant1';
```

**Step 3: Check index usage**
- Look for "Seq Scan" (bad - scanning entire table)
- Look for "Index Scan" (good - using index)
- Check "rows" - should be close to actual returned rows

**Step 4: Add appropriate index**
```sql
CREATE INDEX idx_students_tenant ON students(tenant_id);
ANALYZE students;
```

### High Connection Count

**Diagnosis:**
```sql
SELECT
  state,
  COUNT(*)
FROM pg_stat_activity
WHERE datname = current_database()
GROUP BY state;
```

**Solutions:**
- Close connections properly in code
- Reduce query frequency
- Implement query batching
- Increase connection pool size
- Use connection pooler (PgBouncer)

---

## Best Practices

### Do's

✅ **Use connection pooling**
✅ **Close connections properly**
✅ **Add indexes for common queries**
✅ **Use EXPLAIN ANALYZE**
✅ **Monitor slow queries**
✅ **Regular VACUUM ANALYZE**
✅ **Keep statistics up-to-date**
✅ **Use prepared statements**
✅ **Batch operations**

### Don'ts

❌ **Don't use SELECT ***
❌ **Don't fetch unnecessary data**
❌ **Don't create too many indexes** (hurts inserts)
❌ **Don't ignore slow query warnings**
❌ **Don't forget to paginate**
❌ **Don't create indexes without testing**
❌ **Don't skip ANALYZE**

---

## Resources

- **Supabase Performance:** https://supabase.com/docs/guides/database/performance
- **PostgreSQL Indexes:** https://www.postgresql.org/docs/current/indexes.html
- **Query Optimization:** https://wiki.postgresql.org/wiki/Performance_Optimization

---

**Last Updated:** November 7, 2025
**Owner:** Database Team

