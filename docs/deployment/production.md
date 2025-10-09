# Production Deployment Guide

## Pre-Deployment Checklist

### Code Quality
- [ ] All tests passing (`npm test`)
- [ ] Code coverage > 80%
- [ ] No console errors in production build
- [ ] TypeScript compilation successful
- [ ] Linting passes without errors

### Security
- [ ] MFA enforced for admin users
- [ ] API keys rotated and secure
- [ ] RLS policies reviewed and tested
- [ ] Security scan completed
- [ ] HTTPS enabled
- [ ] CORS configured correctly
- [ ] Rate limiting configured

### Database
- [ ] Migrations tested
- [ ] Backup strategy in place
- [ ] Indexes optimized
- [ ] Query performance validated
- [ ] Data validation rules active

### Configuration
- [ ] Environment variables set
- [ ] Email service configured
- [ ] Payment gateways tested
- [ ] Monitoring enabled
- [ ] Error tracking active
- [ ] Analytics configured

### Performance
- [ ] Load testing completed
- [ ] CDN configured
- [ ] Images optimized
- [ ] Lazy loading implemented
- [ ] Caching strategy active

## Deployment Steps

### 1. Final Testing

```bash
# Run full test suite
npm run test:all

# Run E2E tests
npm run test:e2e

# Run security tests
npm run test:security

# Generate coverage report
npm run test:coverage
```

### 2. Build Production Bundle

```bash
# Create optimized build
npm run build

# Test production build locally
npm run preview
```

### 3. Database Migration

```bash
# Review pending migrations
npm run db:status

# Apply migrations
npm run db:migrate

# Verify migration success
npm run db:verify
```

### 4. Deploy Application

#### Using Lovable Deployment

1. Click "Publish" in Lovable interface
2. Select production environment
3. Review changes
4. Confirm deployment
5. Monitor deployment progress

#### Manual Deployment

```bash
# Build assets
npm run build

# Deploy to hosting service
# (Instructions vary by provider)
```

### 5. Post-Deployment Verification

```bash
# Health check
curl https://your-domain.com/health

# Verify database connection
npm run db:test

# Check monitoring dashboard
open https://your-domain.com/monitoring
```

## Environment Configuration

### Required Environment Variables

```bash
# Database
VITE_SUPABASE_URL=your-supabase-url
VITE_SUPABASE_PUBLISHABLE_KEY=your-anon-key

# Optional Services
RESEND_API_KEY=your-resend-key
MPESA_CONSUMER_KEY=your-mpesa-key
MPESA_CONSUMER_SECRET=your-mpesa-secret
```

### Security Headers

Ensure these headers are configured:

```
Content-Security-Policy: default-src 'self'
X-Frame-Options: DENY
X-Content-Type-Options: nosniff
Strict-Transport-Security: max-age=31536000
```

## Monitoring Setup

### 1. Configure Monitoring Service

Choose and configure:
- Sentry (errors)
- LogRocket (sessions)
- Datadog (infrastructure)
- Bugsnag (crashes)

### 2. Set Up Alerts

Configure alerts for:
- Error rate > 1%
- Response time > 2s
- Database connection failures
- Storage capacity > 80%
- Failed login attempts > 10/min

### 3. Dashboard Setup

Access monitoring dashboard:
```
https://your-domain.com/monitoring
```

Key metrics to monitor:
- Active users
- Error rates
- Response times
- Database performance
- Storage usage

## Backup Strategy

### Automated Backups

Configured backups:
- **Daily**: Database snapshots (30-day retention)
- **Weekly**: Full system backup (90-day retention)
- **Monthly**: Long-term archives (1-year retention)

### Manual Backup

```bash
# Create backup
npm run backup:create

# List backups
npm run backup:list

# Download backup
npm run backup:download <backup-id>
```

### Backup Verification

Test restore process monthly:
```bash
# Restore to test environment
npm run backup:restore <backup-id> --env=test

# Verify data integrity
npm run backup:verify
```

## Rollback Procedure

### Quick Rollback

If critical issues detected:

1. **Immediate Rollback**
```bash
# Revert to previous version
npm run deploy:rollback
```

2. **Database Rollback**
```bash
# Revert last migration
npm run db:rollback

# Restore from backup if needed
npm run backup:restore <backup-id>
```

3. **Verify Rollback**
- Check application health
- Verify user access
- Test critical features
- Monitor error rates

### Post-Rollback

1. Identify root cause
2. Fix issues in development
3. Test thoroughly
4. Plan new deployment

## Scaling Considerations

### Horizontal Scaling

As user base grows:
- Enable auto-scaling
- Configure load balancer
- Implement session persistence
- Optimize database connections

### Database Scaling

Monitor and scale:
- Read replicas for reports
- Connection pooling
- Query optimization
- Index management

### Storage Scaling

Configure:
- CDN for static assets
- Storage auto-scaling
- File compression
- Cleanup policies

## Maintenance Windows

### Planned Maintenance

1. **Schedule**: Announce 48 hours in advance
2. **Timing**: Low-usage periods (weekends, late night)
3. **Duration**: Keep under 2 hours
4. **Communication**: Email + in-app notice

### During Maintenance

```bash
# Enable maintenance mode
npm run maintenance:enable

# Perform updates
npm run db:migrate
npm run deploy:update

# Disable maintenance mode
npm run maintenance:disable
```

## Performance Optimization

### Caching Strategy

Implement caching:
- API responses (5 minutes)
- Static assets (1 year)
- Database queries (1 minute)
- User sessions (1 hour)

### CDN Configuration

Configure CDN for:
- Static assets
- Images
- CSS/JS bundles
- Font files

### Database Optimization

Regular maintenance:
```bash
# Analyze queries
npm run db:analyze

# Rebuild indexes
npm run db:reindex

# Vacuum database
npm run db:vacuum
```

## Troubleshooting

### Common Issues

#### High Error Rate
1. Check error logs: `/monitoring/errors`
2. Review recent changes
3. Check external services
4. Consider rollback

#### Slow Performance
1. Check monitoring: `/monitoring`
2. Review database queries
3. Check CDN status
4. Verify cache hit rates

#### Login Failures
1. Check auth service status
2. Verify MFA configuration
3. Review session settings
4. Check rate limits

### Emergency Contacts

Maintain contact list:
- Technical Lead
- Database Admin
- DevOps Engineer
- Security Officer

## Compliance

### Data Protection

Ensure compliance:
- GDPR (if EU users)
- FERPA (education data)
- Local privacy laws
- Data retention policies

### Audit Requirements

Maintain:
- Access logs (1 year)
- Change logs (2 years)
- Backup logs (3 years)
- Security events (5 years)

## Post-Launch

### Week 1
- Monitor closely (24/7)
- Daily health checks
- User feedback review
- Performance metrics

### Month 1
- Weekly reviews
- Optimization opportunities
- Feature usage analysis
- User satisfaction survey

### Ongoing
- Monthly security audits
- Quarterly performance reviews
- Bi-annual disaster recovery tests
- Annual compliance reviews

## Success Metrics

Track these KPIs:
- Uptime > 99.9%
- Response time < 1s
- Error rate < 0.1%
- User satisfaction > 4.5/5
- Support tickets < 5/day

## Documentation

Keep updated:
- System architecture
- API documentation
- Runbooks
- Incident reports
- Change logs
