# Production Monitoring Guide

This document covers all aspects of production monitoring for SchoolHub Africa.

---

## Overview

SchoolHub uses a multi-layer monitoring approach:
1. **Error Tracking** - Sentry for application errors
2. **Performance Monitoring** - Sentry + Web Vitals
3. **Database Monitoring** - Supabase built-in analytics
4. **Uptime Monitoring** - External service (e.g., UptimeRobot)
5. **Business Metrics** - Custom dashboards in admin panel

---

## 1. Sentry Configuration

### Setup

Sentry is configured in `src/lib/monitoring/sentry.ts` and initialized automatically in production.

**Environment Variables Required:**
```bash
VITE_SENTRY_DSN=https://your-dsn@sentry.io/project-id
```

### Features Enabled

- ✅ Error tracking with stack traces
- ✅ Performance monitoring (10% sampling)
- ✅ Session replay (10% normal, 100% on errors)
- ✅ PII scrubbing (emails, phones, passwords)
- ✅ User/Tenant tagging for correlation
- ✅ Source maps (hidden in production)

### Source Maps Upload

Source maps are generated during production builds with `sourcemap: 'hidden'` mode. This means:
- Source maps are generated but not referenced in the JS files
- Only Sentry can access them via upload
- End users cannot see the original source code

**To upload source maps:**

1. Install Sentry CLI:
```bash
npm install -g @sentry/cli
```

2. Configure auth token:
```bash
export SENTRY_AUTH_TOKEN=your-token-here
```

3. Upload after each deployment:
```bash
sentry-cli releases new production-$(git rev-parse HEAD)
sentry-cli releases files production-$(git rev-parse HEAD) upload-sourcemaps ./dist/assets --url-prefix ~/assets
sentry-cli releases finalize production-$(git rev-parse HEAD)
```

**Automated Upload (CI/CD):**
Add to your build pipeline:
```yaml
# .github/workflows/deploy.yml
- name: Upload source maps to Sentry
  env:
    SENTRY_AUTH_TOKEN: ${{ secrets.SENTRY_AUTH_TOKEN }}
  run: |
    npm run build
    npx @sentry/cli releases new $GITHUB_SHA
    npx @sentry/cli releases files $GITHUB_SHA upload-sourcemaps ./dist/assets --url-prefix ~/assets
    npx @sentry/cli releases finalize $GITHUB_SHA
```

### Alerting

Configure alerts in Sentry dashboard for:

**Critical Errors:**
- Payment processing failures
- Authentication errors
- Database connection errors
- **Action:** Page on-call engineer

**High Priority:**
- API timeout errors (>30s)
- Failed webhook deliveries
- Session replay errors
- **Action:** Slack notification

**Medium Priority:**
- Rate limit exceeded
- Invalid input errors
- Missing environment variables
- **Action:** Email notification

### Error Sampling

Current sampling rates:
- Transactions: 10% (configurable via `tracesSampleRate`)
- Session Replays: 10% normal, 100% on errors
- Adjust based on volume and budget

---

## 2. Supabase Monitoring

### Database Performance

Access Supabase dashboard at: https://app.supabase.com/project/_/reports

**Key Metrics to Monitor:**
- Query performance (>100ms queries)
- Connection pool usage (<80% recommended)
- Database size and growth rate
- RLS policy performance

**Alerts:**
- Slow queries (>1s) - optimize or add indexes
- High connection count (>90%) - increase pool size
- Database size approaching limit - archive old data

### API Monitoring

Monitor edge function performance:
- Function execution time
- Error rates
- Timeout rates
- Cold start frequency

**Set up alerts for:**
- Function error rate >5%
- Average execution time >3s
- Timeout rate >1%

### Health Endpoint

Health check available at: `/api/health`

**Response:**
```json
{
  "status": "healthy",
  "timestamp": "2025-11-07T12:00:00Z",
  "services": {
    "database": "up",
    "authentication": "up",
    "storage": "up"
  }
}
```

**Monitor with:**
- UptimeRobot (5-minute intervals)
- Pingdom
- StatusCake
- Or any HTTP monitor

---

## 3. Web Vitals Monitoring

Web Vitals are tracked via `src/lib/web-vitals.ts`.

### Core Web Vitals

**LCP (Largest Contentful Paint):**
- Target: <2.5s
- Current: Check Sentry performance tab
- **Optimize:** Image loading, bundle size, server response time

**FID (First Input Delay):**
- Target: <100ms
- Current: Check Sentry performance tab
- **Optimize:** Reduce JS execution time, code splitting

**CLS (Cumulative Layout Shift):**
- Target: <0.1
- Current: Check Sentry performance tab
- **Optimize:** Set image dimensions, avoid layout shifts

### Monitoring Dashboard

Web Vitals are automatically sent to Sentry. View them:
1. Go to Sentry > Performance
2. Select "Web Vitals" tab
3. Filter by page/route

**Set up alerts for:**
- LCP >3s (poor)
- FID >200ms (poor)
- CLS >0.25 (poor)

---

## 4. Business Metrics Dashboard

### Admin Dashboard

Access at: `/admin/monitoring`

**Key Metrics:**
- Active users (daily/monthly)
- Student enrollment trends
- Payment success/failure rates
- Invoice generation/payment status
- Communication delivery rates
- System error rate

### Custom Alerts

Configure business alerts:
- Daily active users drop >20%
- Payment failure rate >5%
- Email delivery failure >10%
- SMS delivery failure >15%

---

## 5. Log Aggregation

### Production Logger

All logs use `prodConsole` from `src/lib/production-logger.ts`.

**Log Levels:**
- `error` - Critical errors requiring immediate attention
- `warn` - Important warnings, should be reviewed
- `log` - Informational messages
- `debug` - Debug information (disabled in production)

### Log Retention

**Supabase Logs:**
- Retention: 7 days (free tier) / 90 days (pro tier)
- Export critical logs to external service for longer retention

**Sentry Events:**
- Retention: 90 days (standard plan)
- Archive critical issues for compliance

---

## 6. Incident Response

### Severity Levels

**P0 (Critical):**
- Complete system outage
- Data loss or corruption
- Payment processing failure
- Security breach
- **Response Time:** 15 minutes
- **Escalation:** Page on-call + CTO

**P1 (High):**
- Major feature unavailable
- Severe performance degradation
- Authentication issues
- **Response Time:** 1 hour
- **Escalation:** Slack + on-call engineer

**P2 (Medium):**
- Minor feature issues
- Non-critical performance issues
- **Response Time:** 4 hours
- **Escalation:** Ticket + engineering team

**P3 (Low):**
- Minor bugs
- Enhancement requests
- **Response Time:** Next business day
- **Escalation:** Backlog

### Incident Checklist

When an incident occurs:

1. **Acknowledge** (within response time)
   - [ ] Update status page
   - [ ] Notify stakeholders
   - [ ] Assign incident commander

2. **Investigate**
   - [ ] Check Sentry for errors
   - [ ] Check Supabase logs
   - [ ] Check health endpoints
   - [ ] Review recent deployments

3. **Mitigate**
   - [ ] Implement fix or workaround
   - [ ] Test in staging
   - [ ] Deploy fix
   - [ ] Verify resolution

4. **Communicate**
   - [ ] Update status page
   - [ ] Notify affected users
   - [ ] Send post-mortem

5. **Follow-up**
   - [ ] Write post-mortem (see `INCIDENT_RESPONSE.md`)
   - [ ] Identify root cause
   - [ ] Implement preventive measures
   - [ ] Update runbooks

---

## 7. Performance Baselines

### Current Baselines (as of Nov 2025)

**Response Times:**
- API requests: <200ms (p50), <500ms (p95)
- Database queries: <50ms (p50), <200ms (p95)
- Page load: <2s (p50), <4s (p95)

**Error Rates:**
- API errors: <0.5%
- Database errors: <0.1%
- Client errors: <2%

**Availability:**
- System uptime: 99.9%
- Database uptime: 99.95%

### Monitoring Thresholds

**Yellow (Warning):**
- Response time >2x baseline
- Error rate >2x baseline
- Uptime <99.5%

**Red (Critical):**
- Response time >5x baseline
- Error rate >5x baseline
- Uptime <99%

---

## 8. Monitoring Tools Access

### Sentry
- **URL:** https://sentry.io/organizations/your-org/
- **Access:** Engineering team + on-call
- **Auth:** SSO + 2FA required

### Supabase
- **URL:** https://app.supabase.com/project/your-project
- **Access:** Senior engineers + DevOps
- **Auth:** Email + 2FA required

### Uptime Monitor
- **URL:** https://uptimerobot.com/
- **Access:** DevOps + on-call
- **Auth:** Team account

---

## 9. Monitoring Checklist

### Daily
- [ ] Check error rate in Sentry
- [ ] Review slow queries in Supabase
- [ ] Check system uptime
- [ ] Review failed background jobs

### Weekly
- [ ] Review Web Vitals trends
- [ ] Check database growth
- [ ] Review API performance
- [ ] Audit alert configurations

### Monthly
- [ ] Review monitoring costs
- [ ] Audit log retention
- [ ] Review incident response times
- [ ] Update monitoring documentation

---

## 10. Continuous Improvement

### Metrics to Track

**Engineering:**
- Mean time to detection (MTTD)
- Mean time to resolution (MTTR)
- Deployment frequency
- Change failure rate

**Business:**
- Customer satisfaction score
- Feature adoption rate
- Support ticket volume
- User retention

### Regular Reviews

**Weekly:**
- Review open incidents
- Check monitoring coverage
- Validate alert effectiveness

**Monthly:**
- Performance trends review
- Monitoring tools evaluation
- Cost optimization review

**Quarterly:**
- Incident retrospective
- Monitoring strategy review
- Tool selection evaluation

---

## Support Contacts

**On-Call Engineer:** Check PagerDuty schedule
**DevOps Team:** devops@schoolhub.africa
**Security Team:** security@schoolhub.africa
**Management:** escalation@schoolhub.africa

---

## Additional Resources

- [Incident Response Playbook](./INCIDENT_RESPONSE.md)
- [Deployment Runbook](./DEPLOYMENT_RUNBOOK.md)
- [Troubleshooting Guide](./TROUBLESHOOTING.md)
- [Sentry Best Practices](https://docs.sentry.io/product/best-practices/)
- [Supabase Monitoring](https://supabase.com/docs/guides/platform/performance)

---

**Last Updated:** November 7, 2025
**Next Review:** February 7, 2026

