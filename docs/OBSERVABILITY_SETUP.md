# Observability Setup Guide

## Overview

This document describes the observability infrastructure for BrightPath/SchoolHub Africa, including error tracking, performance monitoring, and E2E test observability.

## Components

### 1. Error Tracking (Sentry)

**Status**: ✅ Integrated

**Configuration**:
- **Location**: `src/lib/sentry.ts`
- **Initialization**: Automatic in production when `VITE_SENTRY_DSN` is set
- **Features**:
  - Error boundary integration
  - Browser tracing (10% sample rate)
  - Session replay (1% normal, 100% on errors)
  - Web Vitals tracking
  - Release tracking via Git tags

**Setup**:
```bash
# Add to production environment variables
VITE_SENTRY_DSN=https://[key]@[org].ingest.sentry.io/[project]
VITE_ENV=production
VITE_APP_VERSION=$(git describe --tags --always)
```

**Features Enabled**:
- Browser tracing with long tasks
- INP (Interaction to Next Paint) tracking
- Web Vitals integration
- Source map uploads (via Sentry CLI)
- User context (automatically set from AuthContext)

**Error Filtering**:
- ResizeObserver loop errors (browser extension noise)
- Non-error promise rejections
- Network errors (expected in offline scenarios)

---

### 2. Performance Monitoring (Web Vitals)

**Status**: ✅ Integrated

**Configuration**:
- **Location**: `src/lib/web-vitals.ts`
- **Initialization**: Automatic on app mount
- **Metrics Tracked**:
  - **LCP** (Largest Contentful Paint) - Target: < 2.5s
  - **FID** (First Input Delay) - Target: < 100ms
  - **CLS** (Cumulative Layout Shift) - Target: < 0.1
  - **FCP** (First Contentful Paint) - Target: < 1.8s
  - **TTFB** (Time to First Byte) - Target: < 800ms

**Integration Points**:
1. **Sentry**: Poor ratings sent as warnings
2. **Database**: All metrics logged to `audit_logs` table
3. **Google Analytics**: If `gtag` is available

**Custom Metrics**:
```typescript
import { reportCustomMetric, measureTiming } from '@/lib/web-vitals';

// Report custom metric
reportCustomMetric('api_call_duration', 150);

// Measure timing between marks
performance.mark('operation-start');
// ... operation ...
performance.mark('operation-end');
measureTiming('operation', 'operation-start', 'operation-end');
```

---

### 3. E2E Test Observability (Playwright)

**Status**: ✅ Configured

**Configuration**:
- **Location**: `playwright.config.ts`
- **Traces**: Captured on first retry (CI) or retain on failure (local)
- **Screenshots**: Captured on failure
- **Videos**: Captured on failure in CI

**CI Integration**:
- **HTML Reports**: Uploaded to GitHub Actions artifacts (30-day retention)
- **Traces**: Uploaded to GitHub Actions artifacts (7-day retention)
- **Location**: `.github/workflows/ci.yml`

**Viewing Reports**:
1. Go to GitHub Actions workflow run
2. Download `playwright-report` artifact
3. Extract and open `index.html` in browser
4. View test results, traces, screenshots, and videos

**Traces**:
- Captured for failed tests
- Includes network requests, DOM snapshots, console logs
- View in Playwright Trace Viewer: `npx playwright show-trace trace.zip`

---

### 4. Error Budget Dashboard

**Status**: 📋 Documentation (Implementation Optional)

**Concept**:
An error budget is the amount of error rate or downtime that a service can accumulate over a period of time before violating an SLA.

**Targets**:
- **Uptime**: 99.9% (43 minutes downtime/month)
- **Error Rate**: < 0.1% of requests
- **Performance**: 75% of users experience "good" Core Web Vitals

**Implementation Options**:

#### Option 1: Sentry Dashboard (Recommended)
- Use Sentry's built-in dashboards
- Create widgets for:
  - Error rate over time
  - Performance metrics (p50, p95, p99)
  - Web Vitals distribution
  - Uptime monitoring

**Setup**:
1. Go to Sentry → Dashboards
2. Create new dashboard
3. Add widgets:
   - Error count (last 30 days)
   - Error rate (requests with errors / total requests)
   - LCP p75, p95, p99
   - CLS distribution
   - FID distribution

#### Option 2: Custom Dashboard (Future)
- Build internal dashboard using Sentry API
- Display:
  - Current error budget remaining
  - Performance trends
  - Alert thresholds
- Location: `/platform-admin/monitoring` (future)

---

### 5. Logging

**Status**: ✅ Integrated

**Components**:
1. **Production Logger** (`src/lib/production-logger.ts`):
   - Redacts sensitive data (passwords, tokens, PINs)
   - Structured logging format
   - Database persistence for critical errors

2. **Database Logging**:
   - Errors logged to `audit_logs` table
   - Retention: 90 days (automated cleanup)
   - Includes: user context, error stack, correlation IDs

3. **Console Logging**:
   - Development: Full logging
   - Production: Filtered (errors only)

---

## Monitoring Checklist

### Daily Checks
- [ ] Review Sentry error feed for new issues
- [ ] Check error rate trends
- [ ] Review performance metrics (LCP, CLS, FID)

### Weekly Checks
- [ ] Review error budget consumption
- [ ] Analyze performance trends
- [ ] Review E2E test results
- [ ] Check for performance regressions

### Monthly Checks
- [ ] Review error budget targets
- [ ] Analyze user-reported issues vs. automated alerts
- [ ] Review monitoring costs (Sentry, etc.)
- [ ] Update runbooks based on incidents

---

## Alerting

### Sentry Alerts

**Recommended Alerts**:
1. **Error Spike**: > 100 errors in 5 minutes
2. **Performance Degradation**: LCP p95 > 4s
3. **High Error Rate**: > 1% of requests failing
4. **Critical Errors**: Unhandled exceptions

**Setup**:
1. Go to Sentry → Alerts
2. Create alert rules
3. Configure notification channels (email, Slack, PagerDuty)

### Uptime Monitoring

**External Services**:
- UptimeRobot
- Pingdom
- StatusCake

**Endpoints to Monitor**:
- Production app URL
- Health check endpoint (if available)
- API endpoints

---

## Performance Budgets

| Metric | Target | Warning Threshold | Critical Threshold |
|--------|--------|-------------------|-------------------|
| LCP    | < 2.5s | 2.5s - 4.0s      | > 4.0s            |
| FID    | < 100ms | 100ms - 300ms    | > 300ms           |
| CLS    | < 0.1  | 0.1 - 0.25       | > 0.25            |
| FCP    | < 1.8s | 1.8s - 3.0s      | > 3.0s            |
| TTFB   | < 800ms | 800ms - 1.8s    | > 1.8s            |

**Monitoring**:
- Web Vitals automatically tracked
- Sentry captures poor ratings
- Database logs all metrics for historical analysis

---

## Release Tracking

### Git Tags

**Format**: `v{MAJOR}.{MINOR}.{PATCH}`

**Example**:
```bash
git tag -a v1.2.3 -m "Release 1.2.3: Add GDPR endpoints"
git push origin v1.2.3
```

**Benefits**:
- Sentry automatically associates errors with releases
- Easy rollback identification
- Performance regression correlation

### Version Environment Variable

**Setup**:
```bash
# In CI/CD pipeline
export VITE_APP_VERSION=$(git describe --tags --always)
```

**Usage**:
- Displayed in Sentry error context
- Helps track which version introduced issues

---

## Troubleshooting

### Sentry Not Working

1. **Check DSN**: Verify `VITE_SENTRY_DSN` is set
2. **Check Environment**: Only initializes in production
3. **Check Console**: Look for Sentry initialization errors
4. **Check Network**: Verify Sentry domains allowed in CSP

### Web Vitals Not Tracking

1. **Check Import**: Verify `web-vitals` package installed
2. **Check Browser**: Some metrics require user interaction
3. **Check Console**: Look for initialization errors
4. **Check Network**: Verify no CORS issues

### Playwright Traces Not Available

1. **Check CI Artifacts**: Verify upload step ran
2. **Check Trace Location**: Should be in `test-results/`
3. **Check Config**: Verify `trace: 'on-first-retry'` in CI

---

## Best Practices

### Error Tracking

1. **Use Correlation IDs**: Include in all error logs
2. **Set User Context**: Automatically done via AuthContext
3. **Redact Sensitive Data**: Already configured in `beforeSend`
4. **Tag Errors**: Use tags for filtering (e.g., `payment`, `auth`)

### Performance Monitoring

1. **Measure Critical Paths**: Use `measureTiming()` for key operations
2. **Monitor Trends**: Check Sentry Performance tab weekly
3. **Set Alerts**: Alert on performance degradation
4. **Track Custom Metrics**: Use `reportCustomMetric()` for business metrics

### E2E Test Observability

1. **Review Traces**: Always check traces for failed tests
2. **Use Screenshots**: Screenshots help debug UI issues
3. **Check Network**: Verify API calls in traces
4. **Document Flaky Tests**: Mark with `test.flaky()` annotation

---

## Related Documentation

- [Production Deployment Runbook](./operations/PRODUCTION_DEPLOYMENT_RUNBOOK.md)
- [Security Hardening Runbook](./operations/SECURITY_HARDENING_RUNBOOK.md)
- [Enterprise Readiness](./ENTERPRISE_READINESS.md)

---

**Last Updated**: 2025-01-24
**Maintainer**: DevOps Team

