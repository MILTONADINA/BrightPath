# Observability

## Monitoring Stack

### Error Tracking
- **Sentry** - Error tracking and performance monitoring
- **Error Boundaries** - React error boundaries
- **Global Error Handlers** - Unhandled error capture

### Performance Monitoring
- **Web Vitals** - Core Web Vitals tracking (LCP, FID, CLS)
- **Sentry Performance** - Transaction monitoring
- **Custom Metrics** - Application-specific metrics

### Logging
- **Production Logger** - Structured logging
- **Audit Logs** - Database audit trail
- **Security Logs** - Security event logging

## Metrics

### Application Metrics
- Error rate
- Response times
- User activity
- Feature usage

### Performance Metrics
- **LCP** (Largest Contentful Paint) - Target: < 2.5s
- **FID** (First Input Delay) - Target: < 100ms
- **CLS** (Cumulative Layout Shift) - Target: < 0.1
- **FCP** (First Contentful Paint) - Target: < 1.8s
- **TTFB** (Time to First Byte) - Target: < 800ms

### Database Metrics
- Query performance
- Connection pool stats
- Table sizes
- Index usage

## Alerting

### Error Alerts
- Error rate > 10 errors/minute
- Critical errors (immediate)
- Payment errors (immediate)

### Performance Alerts
- Response time > 2s (p95)
- Error rate spike
- Database slow queries

## Dashboards

### Application Dashboard
- Error trends
- Performance metrics
- User activity
- Feature adoption

### Database Dashboard
- Query performance
- Connection stats
- Table growth
- Index efficiency

## Setup

### Sentry Configuration

1. Create Sentry project
2. Get DSN
3. Set environment variable: `VITE_SENTRY_DSN`
4. Configure alert rules

### Web Vitals

Web Vitals are automatically tracked and sent to:
- Sentry (for error correlation)
- Analytics endpoint (if configured)

For deployment monitoring, see [DEPLOYMENT.md](DEPLOYMENT.md).

