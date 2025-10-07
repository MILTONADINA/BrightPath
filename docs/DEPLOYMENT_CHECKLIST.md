# Production Deployment Checklist

## Pre-Deployment (1-2 Weeks Before Launch)

### 1. Security Configuration ✅
- [ ] Review all RLS policies on database tables
- [ ] Enable leaked password protection (Supabase Auth settings)
- [ ] Verify all sensitive data is encrypted
- [ ] Review and update CORS settings
- [ ] Audit user roles and permissions
- [ ] Test authentication flows (signup, login, password reset)
- [ ] Verify tenant isolation is working correctly

### 2. Integration Configuration 🔧
- [ ] **M-Pesa Integration**
  - [ ] Switch from sandbox to production credentials
  - [ ] Update consumer key and consumer secret
  - [ ] Update shortcode and passkey
  - [ ] Set `is_sandbox = false` in mpesa_settings
  - [ ] Test with real transaction (small amount)
  - [ ] Verify callback URL is accessible

- [ ] **SMS Integration (Africa's Talking)**
  - [ ] Switch from sandbox to production API key
  - [ ] Update sender ID (must be approved)
  - [ ] Set `is_sandbox = false` in sms_settings
  - [ ] Test with real phone numbers
  - [ ] Verify message delivery

- [ ] **WhatsApp Business API**
  - [ ] Update to production phone number ID
  - [ ] Update access token
  - [ ] Verify webhook is configured
  - [ ] Test message delivery

- [ ] **Email (Resend)**
  - [ ] Verify domain is added and verified
  - [ ] Update RESEND_API_KEY to production key
  - [ ] Test email delivery to various providers
  - [ ] Set up DKIM/SPF records

### 3. Authentication Settings 🔐
- [ ] **Disable** auto-confirm email signups
- [ ] Configure email templates (welcome, reset password, etc.)
- [ ] Set up email rate limiting
- [ ] Configure password requirements
- [ ] Set session timeout duration
- [ ] Configure MFA if required

### 4. Database Optimization 📊
- [ ] Review and optimize slow queries
- [ ] Add necessary indexes
- [ ] Set up automated backups
- [ ] Configure point-in-time recovery
- [ ] Test database restore procedure
- [ ] Review connection pool settings

### 5. Monitoring & Logging 📈
- [ ] Set up error tracking (optional: Sentry, LogRocket, Bugsnag)
- [ ] Configure performance monitoring
- [ ] Set up uptime monitoring
- [ ] Configure alert notifications
- [ ] Set up database query monitoring
- [ ] Enable Edge Function logs

### 6. Testing & Validation ✅
- [ ] Run production validation script
- [ ] Perform end-to-end testing
- [ ] Load testing with expected user volume
- [ ] Security penetration testing
- [ ] Mobile responsiveness testing
- [ ] Cross-browser compatibility testing

### 7. Documentation 📚
- [ ] User training materials
- [ ] Admin guide
- [ ] API documentation (if applicable)
- [ ] Troubleshooting guide
- [ ] Support contact information

### 8. Data Migration 📦
- [ ] Prepare data import scripts
- [ ] Test data migration on staging
- [ ] Backup existing data (if migrating)
- [ ] Plan migration schedule
- [ ] Prepare rollback plan

---

## Launch Day Checklist

### Morning (Before Launch)
- [ ] Final backup of all data
- [ ] Verify all integrations are in production mode
- [ ] Check all monitoring systems are active
- [ ] Review support team availability
- [ ] Prepare incident response plan
- [ ] Send pre-launch notification to users (if applicable)

### Launch Time
1. [ ] Switch authentication to production mode
2. [ ] Deploy latest code to production
3. [ ] Run smoke tests on critical features
4. [ ] Verify all integrations working (M-Pesa, SMS, WhatsApp)
5. [ ] Monitor error rates and performance metrics
6. [ ] Check database performance
7. [ ] Verify user authentication flows

### First Hour After Launch
- [ ] Monitor application logs for errors
- [ ] Check integration success rates
- [ ] Monitor database performance
- [ ] Verify email delivery
- [ ] Test payment processing
- [ ] Check user registration flow
- [ ] Monitor support channels

---

## Post-Launch (First 24 Hours)

### Immediate (Hour 1-4)
- [ ] Active monitoring of all systems
- [ ] Quick response to any critical issues
- [ ] Monitor payment processing
- [ ] Check integration error rates
- [ ] Review user feedback

### Day 1 (Hour 4-24)
- [ ] Review all error logs
- [ ] Analyze performance metrics
- [ ] Check database query performance
- [ ] Review integration success rates
- [ ] Gather user feedback
- [ ] Document any issues encountered

---

## Week 1 Post-Launch

### Daily Tasks
- [ ] Review error rates and trends
- [ ] Monitor payment processing success
- [ ] Check integration reliability
- [ ] Review user support tickets
- [ ] Analyze performance metrics
- [ ] Check database growth and performance

### End of Week
- [ ] Comprehensive performance review
- [ ] Identify optimization opportunities
- [ ] Review user feedback summary
- [ ] Plan for any critical fixes
- [ ] Update documentation based on findings

---

## Production Environment Variables

### Critical Environment Variables to Verify
```bash
# Supabase (Already configured via Lovable Cloud)
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your_anon_key_here

# Edge Function Secrets (Set in backend dashboard)
RESEND_API_KEY=your_resend_key_here
MPESA_CONSUMER_KEY=your_mpesa_key_here
MPESA_CONSUMER_SECRET=your_mpesa_secret_here
AFRICAS_TALKING_API_KEY=<production-key>
WHATSAPP_ACCESS_TOKEN=<production-token>
```

---

## Rollback Procedures

### If Critical Issues Arise
1. **Immediate Actions**
   - [ ] Notify all stakeholders
   - [ ] Enable maintenance mode if available
   - [ ] Document the issue in detail

2. **Assessment**
   - [ ] Determine severity and impact
   - [ ] Identify affected features/users
   - [ ] Estimate time to fix

3. **Decision Matrix**
   - **Minor Issue**: Monitor and fix in place
   - **Major Issue**: Prepare hotfix
   - **Critical Issue**: Execute rollback

4. **Rollback Execution**
   - [ ] Switch integrations back to sandbox
   - [ ] Restore database from backup (if needed)
   - [ ] Deploy previous stable version
   - [ ] Verify rollback success
   - [ ] Notify users of temporary service disruption

5. **Post-Rollback**
   - [ ] Conduct root cause analysis
   - [ ] Fix identified issues
   - [ ] Test thoroughly in staging
   - [ ] Schedule new launch date

---

## Success Criteria

### Day 1
- [ ] Zero critical errors
- [ ] Authentication working 100%
- [ ] Payment processing > 95% success rate
- [ ] SMS delivery > 90% success rate
- [ ] API response time < 500ms (p95)

### Week 1
- [ ] User satisfaction > 80%
- [ ] System uptime > 99.5%
- [ ] All integrations stable
- [ ] No data integrity issues
- [ ] Performance within acceptable limits

---

## Support Contacts

### Emergency Contacts
- **Technical Lead**: [Name/Contact]
- **DevOps**: [Name/Contact]
- **Database Admin**: [Name/Contact]

### Vendor Support
- **M-Pesa**: support@safaricom.co.ke
- **Africa's Talking**: support@africastalking.com
- **Resend**: support@resend.com
- **Supabase**: support@supabase.com

---

## Notes
- This checklist should be customized based on your specific deployment requirements
- Ensure all team members have access to this checklist
- Review and update after each deployment
- Keep detailed logs of all deployment activities
