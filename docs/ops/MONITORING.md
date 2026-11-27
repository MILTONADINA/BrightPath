> **See also**: For comprehensive monitoring setup including Sentry, Grafana, and UptimeRobot, see [`docs/MONITORING_OBSERVABILITY_SETUP.md`](../MONITORING_OBSERVABILITY_SETUP.md).

# Monitoring & Observability

## Monitoring Stack

| Layer | Tool | Purpose |
|-------|------|---------|
| Error Tracking | Backend error reports (`error_logs`, INV-SEC-056) | Exception capture |
| Logging | Console + Supabase | Structured logs |
| Metrics | Supabase Dashboard | DB/API metrics |
| Uptime | External (Recommended) | Availability |

---

## Error Reporting

Browser telemetry is off (LB-26, INV-SEC-054): the portal initialises no Sentry,
PostHog or web-vitals SDK. Browser errors are posted to `POST /logs/errors`,
scrubbed server-side (INV-SEC-056) and stored in `error_logs`. The backend uses
`@sentry/node` only when `SENTRY_DSN` is set.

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

No browser web-vitals beacon is sent (INV-SEC-054). Field performance is measured
in staging on the named low-end device (LB-24).

### Metrics Tracked

- LCP (Largest Contentful Paint)
- FID (First Input Delay)
- CLS (Cumulative Layout Shift)
