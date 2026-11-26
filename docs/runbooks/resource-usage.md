# Runbook: High CPU/Memory Usage

**Last Updated:** December 18, 2025

---

## Symptoms

- Application slow or unresponsive
- Server timeouts (504 Gateway Timeout)
- Memory exceeded errors
- Container restarts in Docker/Kubernetes
- Vercel function timeout errors
- Database performance degradation

---

## Quick Diagnostics

### Step 1: Identify Resource Bottleneck

**Check Vercel Function Metrics:**

```bash
# View recent function invocations
vercel logs --limit=100

# Look for:
# - Execution duration >10s (serverless timeout)
# - Memory exceeded errors
# - Cold start issues
```

**Check Supabase Database:**

```sql
-- Check current database resource usage
SELECT
  datname,
  numbackends as connections,
  xact_commit as transactions,
  blks_read as disk_reads,
  blks_hit as cache_hits
FROM pg_stat_database
WHERE datname = 'postgres';

-- Check active queries consuming resources
SELECT
  pid,
  now() - query_start AS duration,
  state,
  query,
  wait_event_type,
  wait_event
FROM pg_stat_activity
WHERE state != 'idle'
  AND query NOT LIKE '%pg_stat_activity%'
ORDER BY duration DESC
LIMIT 10;
```

**Check Container Resources (if using Docker):**

```bash
# CPU and memory usage
docker stats brightpath-app

# Expected: CPU <70%, Memory <80% of allocated
# Alert if: CPU >85%, Memory >90%
```

### Step 2: Identify the Culprit

**High CPU Common Causes:**

- Infinite loops in code
- Heavy computation (large data processing)
- Inefficient algorithms (O(n²) operations)
- Cryptographic operations (bcrypt, hashing)

**High Memory Common Causes:**

- Memory leaks
- Large data loaded into memory
- File upload handling
- Connection pool exhaustion
- Recursive functions without limits

---

## Immediate Actions (First 10 Minutes)

### Action 1: Check Recent Deployments

```bash
# Did we just deploy?
vercel deployments list --limit=5

# If recent deployment correlates with issue: ROLLBACK
vercel promote [previous-good-deployment]
```

### Action 2: Kill Resource-Heavy Queries

```sql
-- Identify long-running queries
SELECT
  pid,
  usename,
  query_start,
  state,
  query
FROM pg_stat_activity
WHERE state = 'active'
  AND query_start < NOW() - INTERVAL '1 minute'
ORDER BY query_start ASC;

-- Kill specific query (use carefully!)
SELECT pg_cancel_backend([PID]);

-- If cancel doesn't work, terminate
SELECT pg_terminate_backend([PID]);
```

### Action 3: Scale Resources (Temporary)

**Vercel:**

- Upgrade to Pro/Enterprise for higher limits
- Enable "Turbo" mode if available

**Supabase:**

```bash
# Go to: Supabase Dashboard > Settings > Database
# Temporarily upgrade instance size
# Example: From "Small" to "Medium"
```

**Note:** This is a temporary fix; identify root cause!

---

## Diagnosis Procedures

### For High CPU

#### 1. Profile Application Performance

**Check Sentry Performance:**

```bash
# Go to: Sentry > Performance > Transactions
# Sort by: P95 duration
# Look for transactions >3s
```

**Identify Slow Code Paths:**

```typescript
// Add performance marks in suspected areas
// src/lib/utils/performance.ts

export function measurePerformance(label: string) {
  const start = performance.now();
  return () => {
    const duration = performance.now() - start;
    if (duration > 1000) {
      // >1s
      console.warn(`Slow operation: ${label} took ${duration}ms`);
      // Report to Sentry
      Sentry.captureMessage(`Slow operation: ${label}`, {
        level: "warning",
        extra: { duration },
      });
    }
  };
}

// Usage
const done = measurePerformance("student-data-load");
const students = await loadStudents();
done();
```

#### 2. Check for CPU-Intensive Operations

**Common Culprits:**

```typescript
// ❌ BAD: Synchronous heavy computation
function calculateGrades(students: Student[]) {
  return students.map((student) => {
    // Complex calculation in sync loop
    return heavyComputation(student);
  });
}

// ✅ GOOD: Batch processing with async
async function calculateGrades(students: Student[]) {
  const BATCH_SIZE = 100;
  const results = [];

  for (let i = 0; i < students.length; i += BATCH_SIZE) {
    const batch = students.slice(i, i + BATCH_SIZE);
    const batchResults = await Promise.all(
      batch.map((student) => heavyComputation(student))
    );
    results.push(...batchResults);

    // Yield to event loop
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  return results;
}
```

---

### For High Memory

#### 1. Check for Memory Leaks

**Browser Memory Profiling:**

```bash
# Open Chrome DevTools
# Memory tab > Take Heap Snapshot
# Look for:
# - Detached DOM nodes
# - Large arrays/objects
# - Event listeners not cleaned up
```

**Common Memory Leak Patterns:**

```typescript
// ❌ BAD: Event listener not cleaned up
useEffect(() => {
  window.addEventListener("resize", handleResize);
  // Missing cleanup!
}, []);

// ✅ GOOD: Cleanup on unmount
useEffect(() => {
  window.addEventListener("resize", handleResize);
  return () => {
    window.removeEventListener("resize", handleResize);
  };
}, []);

// SUPERSEDED (preflight G1.5, 2026-11-26): direct supabase.from() client queries are a retired pattern.
// Canonical: AGENTS.md rule 3, PLATFORM_INVARIANTS_SPEC.md INV-CONTRACT-012,
// API_DESIGN_SPEC.md §1 (NestJS cursor pagination, at most 100 rows).
// ❌ BAD: Loading entire table
const { data: students } = await supabase.from("students").select("*"); // Could be 10,000+ rows!

// ✅ GOOD: Pagination
const { data: students } = await supabase
  .from("students")
  .select("*")
  .range(0, 99) // Only 100 rows
  .order("created_at", { ascending: false });
```

#### 2. Check Database Connection Pool

```sql
-- Check connection pool usage
SELECT
  count(*) as total_connections,
  count(*) FILTER (WHERE state = 'active') as active,
  count(*) FILTER (WHERE state = 'idle') as idle,
  count(*) FILTER (WHERE state = 'idle in transaction') as idle_in_tx
FROM pg_stat_activity;

-- Alert if:
-- total_connections > 80 (approaching max of 100)
-- idle_in_tx > 10 (transactions not being committed)
```

**Fix Connection Pool Issues:**

> **SUPERSEDED (preflight G1.5, 2026-11-26):** the portal `src/integrations/supabase/client.ts` example below
> is a retired pattern. Clients never query Supabase tables, RPC, Edge Functions, Realtime or Storage directly for business data; portal reads go through `@brightpath/shared/api` and the same-origin `/api` BFF, and backend lists paginate through NestJS (at most 100 rows). Canonical: root `AGENTS.md` rule 3, `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` INV-CONTRACT-012, `docs/architecture/specs/API_DESIGN_SPEC.md` §1 and ADR-005. Backend connection pooling is owned by the
> NestJS Prisma client.

```typescript
// Ensure connections are closed
// src/integrations/supabase/client.ts

// ❌ BAD: Connection not managed
const { data } = await supabase.from("students").select();
// Connection may stay open

// ✅ GOOD: Use connection pooling (already handled by Supabase client)
// But ensure queries complete:
try {
  const { data, error } = await supabase.from("students").select();
  if (error) throw error;
  return data;
} finally {
  // Supabase client handles connection return to pool
}
```

---

## Common Scenarios & Fixes

### Scenario 1: Report Generation Consuming CPU

**Problem:**

```typescript
// Generating PDF for all students at once
const report = await generatePDF(allStudents); // 5000+ students!
```

**Fix:**

```typescript
// Paginate report generation
async function generateReportsInBatches() {
  const BATCH_SIZE = 100;
  const totalStudents = await getStudentCount();
  const batches = Math.ceil(totalStudents / BATCH_SIZE);

  for (let i = 0; i < batches; i++) {
    const offset = i * BATCH_SIZE;
    const students = await getStudents(offset, BATCH_SIZE);
    await generateBatchPDF(students);

    // Progress tracking
    console.log(`Processed batch ${i + 1}/${batches}`);
  }
}
```

---

### Scenario 2: File Upload Memory Spike

**Problem:**

```typescript
// Loading entire file into memory
const file = await req.file.buffer; // 50MB file = 50MB memory!
```

**Fix:**

```typescript
// Stream file to storage
import { pipeline } from "stream/promises";

async function handleFileUpload(file: File) {
  // Upload directly to Supabase Storage without loading into memory
  const { data, error } = await supabase.storage
    .from("documents")
    .upload(`uploads/${file.name}`, file, {
      cacheControl: "3600",
      upsert: false,
    });

  if (error) throw error;
  return data;
}
```

---

### Scenario 3: Inefficient Data Fetching

**Problem:**

```typescript
// N+1 query problem
const students = await getStudents();
for (const student of students) {
  const grades = await getGrades(student.id); // N queries!
  const attendance = await getAttendance(student.id); // N more queries!
}
```

**Fix:**

```typescript
// SUPERSEDED (preflight G1.5, 2026-11-26): direct client supabase.from() is retired; batch related
// data in the NestJS service/Prisma query (AGENTS.md rule 3, INV-CONTRACT-012).
// Use joins to fetch related data in one query
const { data: students } = await supabase
  .from("students")
  .select(
    `
    *,
    grades(*),
    attendance(*)
  `
  )
  .limit(100);
```

---

### Scenario 4: Large JSON Responses

**Problem:**

```typescript
// Sending entire object graph
res.json({
  student: {
    ...allStudentData,
    organization: { ...entireOrg },
    classes: [...allClasses],
    grades: [...allGrades],
  },
}); // Response could be 10MB!
```

**Fix:**

```typescript
// Send only required fields
res.json({
  student: {
    id: student.id,
    name: student.name,
    email: student.email,
    // Minimal data
  },
});

// Load additional data on demand via separate endpoints
```

---

## Monitoring & Alerts

### Key Metrics to Track

**Application:**

- Memory usage % (alert if >85%)
- CPU usage % (alert if >80%)
- Response time P95 (alert if >3s)
- Request rate (requests/second)

**Database:**

- Connection count (alert if >80)
- Query duration P95 (alert if >500ms)
- Cache hit ratio (alert if <90%)

**Vercel Functions:**

- Execution duration (alert if >8s)
- Cold start rate
- Error rate

### Setup Grafana Alerts

```yaml
# Example alert configuration
- alert: HighMemoryUsage
  expr: memory_usage_percent > 85
  for: 5m
  annotations:
    summary: "Memory usage above 85%"

- alert: HighCPUUsage
  expr: cpu_usage_percent > 80
  for: 5m
  annotations:
    summary: "CPU usage above 80%"

- alert: SlowQueries
  expr: database_query_p95_duration_ms > 500
  for: 10m
  annotations:
    summary: "Database queries slow"
```

---

## Prevention Strategies

### Code Level

- [ ] Implement pagination for all list endpoints
- [ ] Use streaming for large file uploads
- [ ] Add query timeouts
- [ ] Lazy load components and data
- [ ] Implement request throttling
- [ ] Use React.memo for heavy components

### Database Level

- [ ] Add indexes on frequently queried columns
- [ ] Regular VACUUM and ANALYZE
- [ ] Connection pooling configured
- [ ] Query performance monitoring

### Infrastructure Level

- [ ] Auto-scaling enabled (if on Kubernetes)
- [ ] Resource limits configured correctly
- [ ] Monitoring and alerting in place
- [ ] Regular performance testing (load tests)

---

## Escalation

Escalate to **Infrastructure Team** if:

- Resource usage >90% sustained
- Unable to identify cause within 30 minutes
- Requires infrastructure scaling
- Database performance tuning needed

---

## Post-Resolution

- [ ] Document root cause
- [ ] Add performance regression tests
- [ ] Update resource limits if needed
- [ ] Implement preventive optimizations
- [ ] Add monitoring for specific issue
- [ ] Schedule code review if needed

---

## Resources

- [Chrome DevTools Memory Profiling](https://developer.chrome.com/docs/devtools/memory-problems/)
- [PostgreSQL Performance Tuning](https://wiki.postgresql.org/wiki/Performance_Optimization)
- [React Performance Optimization](https://react.dev/learn/render-and-commit#optimizing-performance)
