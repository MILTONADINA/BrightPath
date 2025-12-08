# Observability

## Monitoring Stack

| Tool               | Purpose            |
| ------------------ | ------------------ |
| Sentry             | Error tracking     |
| Supabase Dashboard | Database metrics   |
| Vercel Analytics   | Performance        |
| Custom logging     | Application events |

## Error Tracking

### Sentry Integration

```typescript
import * as Sentry from "@sentry/react";

Sentry.init({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.VITE_ENV,
  tracesSampleRate: 0.1,
});
```

### Error Boundaries

```tsx
<Sentry.ErrorBoundary fallback={<ErrorFallback />}>
  <App />
</Sentry.ErrorBoundary>
```

## Logging

### Log Levels

- `error` - Application errors
- `warn` - Recoverable issues
- `info` - Important events
- `debug` - Development details

### Production Console

```typescript
// Production logging stripped
if (process.env.NODE_ENV === "production") {
  console.log = () => {};
  console.debug = () => {};
}
```

## Performance Monitoring

### Core Web Vitals

- LCP (Largest Contentful Paint)
- FID (First Input Delay)
- CLS (Cumulative Layout Shift)

### Custom Metrics

```typescript
performance.mark("api_call_start");
// ... API call
performance.mark("api_call_end");
performance.measure("api_call", "api_call_start", "api_call_end");
```

## Database Monitoring

Via Supabase Dashboard:

- Query performance
- Connection pool usage
- Storage utilization
- Realtime subscriptions

## Alerting

### Alert Types

- Error rate spike
- API latency > 2s
- Database connection failures
- Payment processing failures

### Notification Channels

- Email to ops team
- Slack integration
- PagerDuty for critical
