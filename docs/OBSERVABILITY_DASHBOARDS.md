# Observability Dashboards & Monitoring

**Date:** November 4, 2025
**Purpose:** Guide for monitoring application health, performance, and errors
**Status:** Production Monitoring Setup

---

## Executive Summary

This document describes the observability infrastructure for BrightPath/SchoolHub Africa, including:
- **Error Tracking**: Sentry integration for error monitoring
- **Performance Monitoring**: Web Vitals tracking and budgets
- **Release Tracking**: Sentry release health monitoring
- **CI/CD Integration**: Automated performance budgets in CI

---

## 1. Error Tracking (Sentry)

### Configuration

**File:** `src/lib/sentry.ts`

Sentry is configured to track errors and performance in production only:

```typescript
Sentry.init({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.VITE_ENV || "production",
  tracesSampleRate: 0.1, // 10% of transactions
  release: import.meta.env.VITE_APP_VERSION, // Release tracking
  // ... other config
});
```

### Environment Variables

- `VITE_SENTRY_DSN`: Sentry project DSN (required in production)
- `VITE_ENV`: Environment name (production, staging, development)
- `VITE_APP_VERSION`: Application version (used for release tracking)

### Release Tracking

Releases are automatically tracked using `VITE_APP_VERSION`. This allows:
- Correlation of errors with specific releases
- Deployment tracking
- Performance regression detection

**Setting version:**
```bash
# In .env or CI/CD
VITE_APP_VERSION=v1.2.3
```

### Sentry Dashboard Access

1. **Errors Dashboard**: https://sentry.io/organizations/[org]/projects/[project]/issues/
   - Real-time error tracking
   - Stack traces with source maps
   - User context and breadcrumbs
   - Error frequency and trends

2. **Performance Dashboard**: https://sentry.io/organizations/[org]/projects/[project]/performance/
   - Transaction performance
   - Web Vitals (LCP, FID, CLS, INP)
   - Slow database queries
   - API endpoint performance

3. **Release Health**: https://sentry.io/organizations/[org]/projects/[project]/releases/
   - Crash-free rate per release
   - Error rate per release
   - Performance regression detection
   - Adoption metrics

### Key Metrics to Monitor

- **Crash-Free Rate**: Target > 99.5%
- **Error Rate**: Target < 0.1% of sessions
- **P95 Transaction Time**: Target < 2s
- **Web Vitals Pass Rate**: Target > 75% (see Web Vitals section)

### Alerting

Configure Sentry alerts for:
1. **Critical Errors**: New errors with > 10 occurrences/hour
2. **Performance Degradation**: P95 transaction time > 3s
3. **Release Health**: Crash-free rate < 99%
4. **Error Spike**: Error rate increase > 50% in 1 hour

---

## 2. Web Vitals Monitoring

### Implementation

**File:** `src/lib/web-vitals.ts`

Web Vitals are tracked via:
- Custom implementation using `web-vitals` library
- Sentry browserTracingIntegration (automatic tracking)
- CI/CD budgets (see below)

### Core Web Vitals

| Metric | Target | Budget | Description |
|--------|--------|--------|-------------|
| **LCP** (Largest Contentful Paint) | < 2.5s | < 3.0s | Loading performance |
| **FID** (First Input Delay) | < 100ms | < 200ms | Interactivity |
| **CLS** (Cumulative Layout Shift) | < 0.1 | < 0.15 | Visual stability |
| **INP** (Interaction to Next Paint) | < 200ms | < 300ms | Interactivity (replaces FID) |

### Web Vitals Budgets in CI

**File:** `.github/workflows/ci.yml`

CI workflow enforces Web Vitals budgets using Playwright:

```yaml
- name: Check Web Vitals Budgets
  run: |
    npm run test:web-vitals
```

**Budget Thresholds:**
- LCP: Fail if > 3.0s
- CLS: Fail if > 0.15
- INP: Fail if > 300ms

### Performance Budgets

**File:** `playwright.config.ts` (if configured)

```typescript
expect(page).toHaveWebVitals({
  lcp: { max: 3000 },
  cls: { max: 0.15 },
  inp: { max: 300 },
});
```

### Monitoring Web Vitals

1. **Sentry Performance Dashboard**:
   - View Web Vitals distribution
   - Track trends over time
   - Compare across releases

2. **Google Search Console**:
   - Real user monitoring (RUM)
   - Field data (actual user experience)
   - Core Web Vitals report

3. **Chrome DevTools**:
   - Performance panel
   - Lighthouse audits
   - Web Vitals overlay

### Web Vitals Dashboard Setup

1. **Sentry Dashboard**:
   - Navigate to Performance → Web Vitals
   - Filter by environment and release
   - Set up alerts for budget violations

2. **Google Analytics** (if configured):
   - Enable Web Vitals tracking
   - View in GA4 → Reports → Engagement → Web Vitals

3. **Custom Dashboard** (optional):
   - Create Grafana/DataDog dashboard
   - Query Sentry API for Web Vitals metrics
   - Visualize trends and alerts

---

## 3. Release Health Monitoring

### Release Tracking

Releases are automatically tracked in Sentry when `VITE_APP_VERSION` is set:

```typescript
release: import.meta.env.VITE_APP_VERSION || undefined
```

### Release Health Metrics

Monitor per-release:
1. **Crash-Free Rate**: % of sessions without crashes
2. **Error Rate**: Errors per 1,000 sessions
3. **Adoption**: % of users on new release
4. **Performance**: P95 transaction time vs. previous release

### Release Health Dashboard

**Sentry Release Health URL:**
```
https://sentry.io/organizations/[org]/projects/[project]/releases/[version]/
```

**Key Views:**
- **Overview**: Crash-free rate, error rate, adoption
- **Issues**: New errors introduced in release
- **Performance**: Performance regression detection
- **User Impact**: Affected users and sessions

### Best Practices

1. **Tag Releases**: Always set `VITE_APP_VERSION` in production
2. **Monitor First 24 Hours**: Closely watch new releases
3. **Set Up Alerts**: Alert on crash-free rate < 99%
4. **Rollback Threshold**: Define clear rollback criteria

---

## 4. CI/CD Integration

### Playwright Reports

**File:** `.github/workflows/ci.yml`

Playwright HTML reports and traces are uploaded as CI artifacts:

```yaml
- name: Upload Playwright Report
  uses: actions/upload-artifact@v4
  if: always()
  with:
    name: playwright-report
    path: playwright-report/
    retention-days: 30
```

**Access Reports:**
- CI run → Artifacts → playwright-report
- View HTML report in browser
- Download traces for debugging

### Web Vitals Budget Checks

**File:** `.github/workflows/ci.yml`

```yaml
- name: Check Web Vitals Budgets
  run: npm run test:web-vitals
```

**Budget Enforcement:**
- Fails CI if budgets exceeded
- Provides detailed violation report
- Prevents performance regressions

### Performance Regression Detection

1. **Baseline Comparison**: Compare current metrics vs. baseline
2. **Threshold Alerts**: Alert if metrics exceed thresholds
3. **Trend Analysis**: Track metrics over time

---

## 5. Dashboard Access & URLs

### Sentry Dashboards

1. **Issues Dashboard**:
   - URL: `https://sentry.io/organizations/[org]/projects/[project]/issues/`
   - Purpose: Real-time error tracking

2. **Performance Dashboard**:
   - URL: `https://sentry.io/organizations/[org]/projects/[project]/performance/`
   - Purpose: Transaction performance and Web Vitals

3. **Releases Dashboard**:
   - URL: `https://sentry.io/organizations/[org]/projects/[project]/releases/`
   - Purpose: Release health and adoption

4. **Web Vitals Dashboard**:
   - URL: `https://sentry.io/organizations/[org]/projects/[project]/performance/vitals/`
   - Purpose: Core Web Vitals tracking

### GitHub Actions

1. **CI Artifacts**:
   - URL: `https://github.com/[org]/[repo]/actions/runs/[run-id]`
   - Artifacts: Playwright reports, test results

2. **Workflow Runs**:
   - URL: `https://github.com/[org]/[repo]/actions`
   - View: All CI/CD runs and status

---

## 6. Alerting Configuration

### Sentry Alerts

**Recommended Alert Rules:**

1. **Critical Errors**:
   - Condition: New error with > 10 occurrences/hour
   - Action: Email + Slack notification
   - Severity: High

2. **Performance Degradation**:
   - Condition: P95 transaction time > 3s
   - Action: Email notification
   - Severity: Medium

3. **Release Health**:
   - Condition: Crash-free rate < 99%
   - Action: Email + PagerDuty (if configured)
   - Severity: High

4. **Web Vitals Budget Violation**:
   - Condition: LCP > 3.0s OR CLS > 0.15 OR INP > 300ms
   - Action: Email notification
   - Severity: Medium

### CI/CD Alerts

**GitHub Actions Notifications:**
- Configure workflow failure notifications
- Set up Slack integration for CI failures
- Email notifications for critical workflow failures

---

## 7. Performance Budgets

### Current Budgets

| Metric | Target | Budget | CI Enforcement |
|--------|--------|--------|----------------|
| LCP | < 2.5s | < 3.0s | ✅ Yes |
| CLS | < 0.1 | < 0.15 | ✅ Yes |
| INP | < 200ms | < 300ms | ✅ Yes |
| Bundle Size | - | < 500KB (gzipped) | ⚠️ Manual |

### Budget Enforcement

- **CI**: Automated checks via Playwright
- **Sentry**: Real-time monitoring and alerts
- **Manual**: Regular Lighthouse audits

### Updating Budgets

1. Review current performance metrics
2. Set realistic targets (75th percentile)
3. Update CI configuration
4. Update this document
5. Configure Sentry alerts

---

## 8. Troubleshooting

### Common Issues

**1. Sentry not tracking errors:**
- Check `VITE_SENTRY_DSN` is set
- Verify `import.meta.env.PROD` is true
- Check browser console for Sentry errors

**2. Web Vitals not tracked:**
- Verify `web-vitals.ts` is imported
- Check Sentry browserTracingIntegration is enabled
- Verify Web Vitals library is installed

**3. Release tracking not working:**
- Check `VITE_APP_VERSION` is set
- Verify release appears in Sentry dashboard
- Check Sentry release configuration

**4. CI budget checks failing:**
- Review Playwright test configuration
- Check network conditions in CI
- Verify budget thresholds are realistic

---

## 9. Related Documentation

- [Sentry Configuration](src/lib/sentry.ts)
- [Web Vitals Implementation](src/lib/web-vitals.ts)
- [CI/CD Workflow](.github/workflows/ci.yml)
- [Security Audit](docs/SECURITY_AUDIT_COMPLETION.md)
- [Performance Optimization Guide](docs/PERFORMANCE_OPTIMIZATION.md)

---

## 10. Next Steps

### Immediate Actions

1. ✅ Configure Sentry DSN in production
2. ✅ Set `VITE_APP_VERSION` in CI/CD
3. ✅ Set up Sentry alerts
4. ✅ Review Web Vitals budgets

### Future Enhancements

1. **Real User Monitoring (RUM)**:
   - Integrate Google Analytics 4
   - Set up custom RUM dashboard
   - Track field data vs. lab data

2. **Advanced Analytics**:
   - Set up Grafana dashboards
   - Integrate with DataDog/New Relic
   - Create custom performance dashboards

3. **A/B Testing**:
   - Performance A/B tests
   - Feature flag performance tracking
   - Gradual rollout monitoring

---

**Last Updated**: November 4, 2025
**Maintained By**: DevOps Team
**Next Review**: December 4, 2025

