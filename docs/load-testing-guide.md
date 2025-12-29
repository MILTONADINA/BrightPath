# BrightPath Load Testing Guide

## Overview

This guide walks through executing load tests to validate BrightPath can handle production traffic volumes.

---

## Prerequisites

### 1. Install k6

```bash
# Windows (using Chocolatey)
choco install k6

# macOS
brew install k6

# Linux
sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
sudo apt-get update
sudo apt-get install k6

# Verify installation
k6 version
```

### 2. Set Environment Variables

```bash
# Copy example and fill in values
cp .env.testing.example .env.testing

# Edit .env.testing with your test environment details
# STAGING_URL=https://staging.brightpath.education
# PROD_URL=https://app.brightpath.education
# TEST_USER_EMAIL=loadtest@brightpath.education
# TEST_USER_PASSWORD=your_test_password
```

---

## Test Scenarios

### 1. Enrollment Load Test

**Target:** 1000 concurrent users creating student enrollments

```bash
# Run against staging
k6 run --env TARGET_URL=https://staging.brightpath.education tests/load/enrollment.js

# Expected Results:
# - P95 response time: <3s
# - Error rate: <1%
# - Successful enrollments: >95%
```

### 2. Attendance Load Test

**Target:** 100 concurrent teachers marking attendance

```bash
k6 run tests/load/attendance.js

# Expected Results:
# - P95 response time: <2s
# - Error rate: <0.5%
# - Successful attendance marks: >98%
```

### 3. Payment Load Test

**Target:** 100 transactions per second (TPS)

```bash
k6 run tests/load/payment.js

# Expected Results:
# - P95 response time: <5s (includes external gateway)
# - Error rate: <2%
# - Payment success rate: >95%
```

---

## Running All Tests

### Using the Automation Script

```bash
cd tests/load

# Make script executable (Linux/Mac)
chmod +x ../../scripts/run-load-tests.sh

# Run all tests against staging
../../scripts/run-load-tests.sh staging

# Run all tests against production (use with caution!)
../../scripts/run-load-tests.sh production
```

### Manual Execution

```bash
# 1. Enrollment test
k6 run --vus 1000 --duration 5m tests/load/enrollment.js > results/enrollment_$(date +%Y%m%d).txt

# 2. Attendance test
k6 run --vus 100 --duration 5m tests/load/attendance.js > results/attendance_$(date +%Y%m%d).txt

# 3. Payment test
k6 run --vus 100 --duration 3m tests/load/payment.js > results/payment_$(date +%Y%m%d).txt
```

---

## Interpreting Results

### Key Metrics

**Response Time Percentiles:**

- P50 (median): Typical user experience
- P95: 95% of requests faster than this
- P99: Worst case for most users
- Max: Absolute worst case

**Thresholds:**

```javascript
// From our test scripts
'http_req_duration': ['p(95)<3000'],  // 95% under 3s
'http_req_failed': ['rate<0.01'],     // <1% errors
```

### Sample Good Results

```
✓ http_req_duration.......: avg=850ms  p(95)=2100ms p(99)=2800ms max=4200ms
✓ http_req_failed.........: 0.45%
✓ http_reqs...............: 45000 (150/s)
✓ vus.....................: 1000
✓ vus_max.................: 1000
```

### Sample Bad Results (Action Required)

```
✗ http_req_duration.......: avg=5200ms p(95)=8500ms  ← Too slow!
✗ http_req_failed.........: 12.3%                      ← Too many errors!
  http_reqs...............: 8500 (28/s)               ← Low throughput
```

**If tests fail:**

1. Check `docs/runbooks/resource-usage.md`
2. Review `docs/runbooks/database-performance.md`
3. Optimize slow queries
4. Consider infrastructure scaling

---

## Progressive Load Testing

### Phase 1: Baseline (Current Load)

```bash
# Simulate current production load
k6 run --vus 50 --duration 10m tests/load/enrollment.js
```

### Phase 2: Target Load (Expected Growth)

```bash
# 2x current load
k6 run --vus 100 --duration 10m tests/load/enrollment.js
```

### Phase 3: Peak Load (2x Target)

```bash
# 4x current load
k6 run --vus 200 --duration 5m tests/load/enrollment.js
```

### Phase 4: Stress Test (Find Breaking Point)

```bash
# Ramp up until failures
k6 run --stage 5m:500,5m:1000,5m:2000 tests/load/enrollment.js
```

---

## Cloud-based Load Testing (k6 Cloud)

### Setup

```bash
# Login to k6 Cloud
k6 login cloud

# Run test in cloud
k6 cloud tests/load/enrollment.js
```

**Benefits:**

- Run from multiple geographic locations
- Higher load capacity
- Better reporting
- No impact on local network

**Cost:** Check https://k6.io/pricing

---

## Monitoring During Tests

### 1. Watch Application Logs

```bash
# Staging
vercel logs --filter="staging" --follow

# Sentry errors
# Go to: https://sentry.io/organizations/[org]/issues/
```

### 2. Database Performance

```sql
-- Monitor active queries during test
SELECT
  pid,
  now() - query_start AS duration,
  state,
  query
FROM pg_stat_activity
WHERE state != 'idle'
ORDER BY duration DESC;

-- Connection count
SELECT count(*) FROM pg_stat_activity;
```

### 3. System Resources

```bash
# If using monitoring stack
# Go to: http://localhost:3000 (Grafana)
# Watch: CPU, Memory, Response Times
```

---

## Performance Benchmarks

### Target Performance (Production)

| Metric                  | Target    | Acceptable | Critical  |
| ----------------------- | --------- | ---------- | --------- |
| **Response Time (P95)** | <1.5s     | <3s        | >5s       |
| **Response Time (P99)** | <3s       | <5s        | >10s      |
| **Error Rate**          | <0.1%     | <1%        | >5%       |
| **Throughput**          | 200 req/s | 100 req/s  | <50 req/s |
| **Database CPU**        | <50%      | <70%       | >85%      |
| **App Memory**          | <60%      | <80%       | >90%      |

### Concurrent Users

| Scenario       | Target Users | Peak Users | Stress Test |
| -------------- | ------------ | ---------- | ----------- |
| **Enrollment** | 500          | 1000       | 2000        |
| **Attendance** | 100          | 200        | 500         |
| **Payments**   | 50           | 100        | 200         |

---

## Troubleshooting

### Problem: High Error Rate

**Check:**

1. Application logs for errors
2. Database connection pool saturation
3. Rate limiting triggered
4. External API failures (M-Pesa, etc.)

**Action:**

- Review error logs
- Scale database if needed
- Increase connection pool
- Add retry logic

### Problem: Slow Response Times

**Check:**

1. Database query performance
2. N+1 query problems
3. Missing indexes
4. Large payload sizes

**Action:**

- Use `EXPLAIN ANALYZE` on slow queries
- Add database indexes
- Implement pagination
- Optimize data fetching

### Problem: Database Saturation

**Check:**

```sql
-- Long-running queries
SELECT * FROM pg_stat_activity
WHERE state = 'active'
AND now() - query_start > interval '5 seconds';
```

**Action:**

- Kill long queries
- Add indexes
- Optimize queries
- Scale database tier

---

## Reporting Results

### Create Performance Report

```markdown
# Load Test Results - [Date]

## Test Configuration

- **Environment:** Staging
- **Duration:** 10 minutes
- **Target Load:** 1000 concurrent users

## Results Summary

✅ **PASSED** - All thresholds met

### Enrollment Test

- Virtual Users: 1000
- Total Requests: 45,000
- Throughput: 75 req/s
- P95 Response Time: 2.1s (target: <3s)
- Error Rate: 0.4% (target: <1%)

### Database Performance

- Max Connections: 45/100
- Max CPU: 62%
- Slow Queries: 0

### Recommendations

1. Current infrastructure can handle 2x current load
2. Monitor database CPU during peak hours
3. Consider connection pool increase for 5x growth

## Artifacts

- Full results: `results/enrollment_20251218.txt`
- Grafana screenshots: `results/screenshots/`
```

---

## Continuous Load Testing

### Set Up Scheduled Tests

```yaml
# .github/workflows/load-test.yaml
name: Weekly Load Test

on:
  schedule:
    - cron: "0 2 * * 0" # Every Sunday at 2 AM
  workflow_dispatch:

jobs:
  load-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - name: Run Load Tests
        run: |
          # Install k6
          # Run tests
          # Upload results
```

---

## Best Practices

1. **Test in staging first** - Never run load tests in production without approval
2. **Ramp up gradually** - Don't go from 0 to 1000 users instantly
3. **Monitor everything** - Watch DB, app, logs during tests
4. **Document results** - Keep history for trend analysis
5. **Test regularly** - Run monthly/quarterly to catch regressions
6. **Test realistic scenarios** - Use production-like data and workflows

---

## Next Steps

After successful load testing:

1. [ ] Document baseline performance
2. [ ] Set up performance monitoring alerts
3. [ ] Schedule quarterly load tests
4. [ ] Create capacity planning document
5. [ ] Plan infrastructure scaling triggers

---

**For questions or issues, see:** [Resource Usage Runbook](../docs/runbooks/resource-usage.md)
