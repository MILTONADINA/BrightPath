> **See also**: For comprehensive monitoring setup including Sentry, Grafana, and UptimeRobot, see [`docs/MONITORING_OBSERVABILITY_SETUP.md`](../MONITORING_OBSERVABILITY_SETUP.md).

# Monitoring & Observability

## Monitoring Stack

| Layer | Tool | Purpose |
|-------|------|---------|
| Error Tracking | Sentry | Exception capture |
| Logging | Console + Supabase | Structured logs |
| Metrics | Supabase Dashboard | DB/API metrics |
| Uptime | External (Recommended) | Availability |

---

## Sentry Integration

### Configuration

```typescript
// main.tsx
Sentry.init({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.MODE,
  release: 'brightpath@' + APP_VERSION,
});
```

### Error Capture

```typescript
try {
  await riskyOperation();
} catch (error) {
  Sentry.captureException(error, {
    tags: { feature: 'payments' },
    extra: { userId: user.id }
  });
}
```

---

## Logging

### PII-Safe Logging

```typescript
import { prodConsole } from '@/lib/production-logger';

// Safe: Redacts PII automatically
prodConsole.warn('User action:', { userId, action });

// Never log sensitive data directly
```

### Audit Logs

Stored in `audit_logs` table:
- User actions
- Permission changes
- Admin operations
- Auth events

---

## Alerts

### Recommended Alert Thresholds

| Metric | Warning | Critical |
|--------|---------|----------|
| Error rate | > 1% | > 5% |
| Response time | > 2s | > 5s |
| DB connections | > 80% | > 95% |
| Payment failures | > 10% | > 25% |

### Alert Channels

- Slack: Immediate notifications
- Email: Daily digest
- PagerDuty: Critical (production only)

---

## Dashboards

### Recommended Dashboards

1. **System Health**
   - Uptime
   - Error rate
   - Response times

2. **Business Metrics**
   - Active users
   - Payments processed
   - New signups

3. **Security**
   - Failed logins
   - RLS violations
   - Suspicious activity

---

## Supabase Dashboard

Monitor via Supabase Dashboard:
- API requests
- Database size
- Active connections
- Function invocations

---

## Performance Monitoring

### Web Vitals

```typescript
// Tracked automatically
import { initWebVitals } from '@/lib/web-vitals';
initWebVitals();
```

### Metrics Tracked

- LCP (Largest Contentful Paint)
- FID (First Input Delay)
- CLS (Cumulative Layout Shift)
