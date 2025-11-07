# Incident Response Playbook

**System:** SchoolHub Africa
**Version:** 1.0
**Date:** November 7, 2025
**Owner:** Engineering & DevOps Team

---

## Incident Classification

### Severity Levels

**P0 - CRITICAL** 🔴
- **Impact:** Complete system outage, data loss, security breach
- **Examples:** Database down, payment processing failure, ransomware
- **Response Time:** 15 minutes
- **Notification:** Immediate (page on-call, alert CTO)
- **Communication:** Every 30 minutes

**P1 - HIGH** 🟠
- **Impact:** Major feature unavailable, severe degradation
- **Examples:** Authentication issues, grade submission failing
- **Response Time:** 1 hour
- **Notification:** Slack + on-call engineer
- **Communication:** Every 1 hour

**P2 - MEDIUM** 🟡
- **Impact:** Minor feature issues, moderate degradation
- **Examples:** Report generation slow, non-critical service down
- **Response Time:** 4 hours
- **Notification:** Slack notification
- **Communication:** When resolved

**P3 - LOW** 🟢
- **Impact:** Minor bugs, cosmetic issues
- **Examples:** Typos, UI glitches, nice-to-have features
- **Response Time:** Next business day
- **Notification:** Ticket system
- **Communication:** In release notes

---

## Response Team

### Roles & Responsibilities

**Incident Commander (IC):**
- Overall coordination
- Decision-making authority
- Stakeholder communication
- Post-mortem ownership
- **Contact:** Engineering Manager

**Technical Lead:**
- Technical investigation
- Fix implementation
- System recovery
- **Contact:** Senior DevOps Engineer

**Communication Lead:**
- User communication
- Status page updates
- Internal notifications
- **Contact:** Customer Success Manager

**Security Lead (if security incident):**
- Security assessment
- Threat containment
- Forensics
- **Contact:** Security Engineer

---

## Phase 1: Detection & Assessment (0-15 min)

### Step 1: Incident Detected

**Sources:**
- Monitoring alerts (Sentry, Supabase)
- User reports
- Health check failures
- Team member observation

**Action:** Acknowledge alert within 5 minutes

### Step 2: Assess Severity

**Questions to Answer:**
1. How many users affected?
2. What functionality is impacted?
3. Is data at risk?
4. Is this a security issue?
5. What's the business impact?

**Tool:** Severity Decision Tree

```
Users Affected?
├─ All/Most → P0 or P1
├─ Some → P1 or P2
└─ Few → P2 or P3

Functionality?
├─ Core (Auth, Payments) → P0 or P1
├─ Important (Grades, Attendance) → P1 or P2
└─ Nice-to-have → P2 or P3

Data at Risk?
├─ Yes → P0
└─ No → [Continue assessment]
```

### Step 3: Declare Incident

**P0/P1 Actions:**
1. Page on-call engineer
2. Create Slack incident channel: `#incident-YYYY-MM-DD`
3. Start incident log (document timeline)
4. Alert CTO (P0 only)
5. Update status page

**Template Message:**
```
🚨 INCIDENT DECLARED - [P0/P1]

Summary: [One-line description]
Impact: [Who/what is affected]
IC: @[name]
Channel: #incident-YYYY-MM-DD
Started: [Time]
ETA: [Estimate or "Investigating"]
```

---

## Phase 2: Containment (15-30 min)

### Step 1: Immediate Actions

**Stop the Bleeding:**
- [ ] Enable maintenance mode (if needed)
- [ ] Disable affected features
- [ ] Block malicious traffic (if security)
- [ ] Take backups/snapshots
- [ ] Preserve logs

**Commands:**
```bash
# Enable maintenance mode
# (Would need to be implemented)

# Check system status
curl https://schoolhub.africa/api/health

# Check error rate in Sentry
# (Use Sentry dashboard)

# Capture logs
# (Supabase dashboard → Logs)
```

### Step 2: Communicate

**Internal:**
- Update incident channel every 15 minutes
- Keep team informed of actions

**External (if >10 min downtime):**
- Update status page
- Send notification email to admins
- Post on social media (if major)

**Status Page Template:**
```markdown
## 🚨 Service Disruption

**Status:** Investigating / Identified / Monitoring / Resolved

**Impact:** [Description of what's affected]

**Started:** [Time]
**Last Update:** [Time]
**ETA:** [Estimate or "Under investigation"]

We apologize for the inconvenience. Updates every 30 minutes.

---

**Updates:**
- [Time] - [What happened/action taken]
- [Time] - [Progress update]
```

---

## Phase 3: Investigation & Diagnosis (30 min - 2 hours)

### Step 1: Gather Information

**System State:**
```bash
# Check Sentry errors
# https://sentry.io/[project]/issues/

# Check Supabase metrics
# Database performance, API errors, edge function logs

# Check recent deployments
git log --oneline -10

# Check recent database migrations
ls -lt supabase/migrations/ | head -10
```

**Timeline:**
- When did it start?
- What changed recently?
- Is it getting worse?
- Is it intermittent?

### Step 2: Form Hypothesis

**Common Patterns:**
- Recent deployment caused issue
- Database query performance degraded
- Third-party service down
- Configuration change
- DDoS or malicious traffic

### Step 3: Test Hypothesis

**Safe Testing:**
- Use staging environment
- Test in isolation
- Don't make changes in production yet
- Document findings

---

## Phase 4: Resolution (Variable)

### Step 1: Implement Fix

**Options:**
1. **Rollback** (fastest for deployment issues)
   ```bash
   git revert [commit-hash]
   npm run build
   # Deploy
   ```

2. **Hotfix** (for bugs)
   ```bash
   git checkout -b hotfix/incident-YYYY-MM-DD
   # Fix code
   npm run test
   git commit -m "fix: [incident description]"
   # Deploy
   ```

3. **Configuration Change**
   - Update environment variables
   - Restart services
   - Monitor closely

4. **Database Fix**
   - Run migration to fix data
   - Use PITR if needed
   - Validate integrity

### Step 2: Deploy Fix

**Deployment Checklist:**
- [ ] Fix tested in staging
- [ ] Rollback plan ready
- [ ] Monitoring active
- [ ] Team standing by
- [ ] Status page updated

**Deploy:**
```bash
# Run tests
npm run test
npm run test:e2e

# Build
npm run build

# Deploy (via CI/CD or manual)
# ...

# Verify deployment
curl https://schoolhub.africa/api/health
```

### Step 3: Verify Resolution

**Validation:**
- [ ] Error rate returned to normal
- [ ] Affected functionality works
- [ ] User reports stopped
- [ ] Monitoring shows green
- [ ] Spot check with users

**Monitor for:** 30-60 minutes after fix

---

## Phase 5: Recovery & Communication

### Step 1: Confirm Resolution

**Criteria:**
- System stable for 30+ minutes
- No recurring errors
- Users can access system
- All checks passing

### Step 2: Communicate Resolution

**Status Page:**
```markdown
## ✅ Incident Resolved

**Status:** Resolved

**Duration:** [X hours Y minutes]
**Impact:** [Summary]
**Root Cause:** [Brief explanation]
**Resolution:** [What was done]

The system is now fully operational. We apologize for the disruption.

If you continue to experience issues, please contact support.

**Incident Report:** [Link to post-mortem]
```

**User Email (for P0/P1):**
```markdown
Subject: Service Restored - [Date]

Dear SchoolHub User,

We're writing to inform you that the service disruption that occurred on [Date] from [Start Time] to [End Time] has been fully resolved.

**What happened:** [Brief explanation]

**Impact:** [What was affected]

**Resolution:** [What we did to fix it]

**Prevention:** [What we're doing to prevent recurrence]

We sincerely apologize for any inconvenience this may have caused. If you have any questions or continue to experience issues, please don't hesitate to contact our support team.

Thank you for your patience and understanding.

Best regards,
SchoolHub Team
```

### Step 3: Internal Handover

**Immediate:**
- [ ] Update incident log (final timeline)
- [ ] Close incident channel (or archive)
- [ ] Thank the team
- [ ] Get some rest if long incident

**Within 24 hours:**
- [ ] Schedule post-mortem meeting
- [ ] Assign post-mortem owner
- [ ] Gather data and logs
- [ ] Create post-mortem document

---

## Phase 6: Post-Mortem (Within 48 hours)

### Post-Mortem Meeting

**Attendees:**
- Incident Commander
- Technical Lead
- Engineering team members who responded
- Product Manager
- CTO (for P0)

**Duration:** 60 minutes

**Agenda:**
1. Timeline review (10 min)
2. Root cause analysis (20 min)
3. What went well (10 min)
4. What could be improved (15 min)
5. Action items (5 min)

### Post-Mortem Document

**Template:**

```markdown
# Incident Post-Mortem: [Title]

**Date:** [Date]
**Duration:** [Hours]
**Severity:** [P0/P1/P2]
**Impact:** [Description]

## Summary

[2-3 sentence summary of what happened]

## Timeline

| Time | Event |
|------|-------|
| 14:32 | First alert received |
| 14:35 | Incident declared (P1) |
| 14:40 | Root cause identified |
| 15:10 | Fix deployed |
| 15:25 | Incident resolved |

## Root Cause

[Detailed explanation of what caused the incident]

## Impact

- **Users Affected:** [Number/percentage]
- **Services Affected:** [List]
- **Data Loss:** [None/description]
- **Financial Impact:** [Estimate]
- **Reputation Impact:** [Assessment]

## Resolution

[What was done to fix the issue]

## What Went Well

- Quick detection (5 minutes)
- Fast team assembly
- Clear communication
- [Other positives]

## What Could Be Improved

- Earlier detection possible with [X]
- Faster diagnosis if we had [Y]
- Better communication about [Z]

## Action Items

1. [ ] [Action] - Owner: @person - Due: [Date]
2. [ ] [Action] - Owner: @person - Due: [Date]
3. [ ] [Action] - Owner: @person - Due: [Date]

## Preventive Measures

- [What we're doing to prevent this happening again]

## Lessons Learned

- [Key takeaways]

---

**Document Owner:** [IC Name]
**Reviewed By:** [CTO/VP Eng]
**Date:** [Date]
```

### Action Items Follow-Up

- [ ] Create GitHub issues for each action item
- [ ] Assign owners and due dates
- [ ] Track in weekly engineering meetings
- [ ] Verify completion

---

## Incident Types & Response

### 1. Database Incident

**Symptoms:**
- Query errors
- Timeouts
- Connection failures
- Data inconsistency

**Response:**
1. Check Supabase dashboard
2. Check slow query log
3. Check connection count
4. Consider PITR if data corruption
5. See `BACKUP_RECOVERY.md`

### 2. Payment Incident

**Symptoms:**
- Payment failures
- Webhook errors
- Incorrect amounts
- Duplicate charges

**Response:**
1. Check payment provider status
2. Check webhook logs
3. Verify idempotency keys
4. Manual reconciliation if needed
5. Refund if necessary

**Critical:** Never delete payment records, only mark as reversed

### 3. Security Incident

**Symptoms:**
- Unauthorized access
- Data breach
- Suspicious activity
- DDoS attack

**Response:**
1. Activate security team
2. Contain threat immediately
3. Preserve evidence
4. Follow `SECURITY_AUDIT.md`
5. Notify authorities (if required)
6. User notification (if data breach)

**See:** `docs/SECURITY_AUDIT.md` section on incident response

### 4. Performance Incident

**Symptoms:**
- Slow page loads
- Timeouts
- High latency
- Resource exhaustion

**Response:**
1. Check Web Vitals dashboard
2. Check database performance
3. Check CDN status
4. Review recent changes
5. Scale resources if needed
6. Implement caching/optimization

### 5. Third-Party Service Incident

**Symptoms:**
- Email/SMS not sending
- Payment gateway down
- External API errors

**Response:**
1. Verify service status page
2. Check API credentials
3. Implement fallback if available
4. Queue operations for retry
5. Communicate to users
6. Contact vendor support

---

## Communication Templates

### Initial Notification (P0/P1)

**Slack:**
```
🚨 INCIDENT: [Title]
Severity: P0/P1
Impact: [Description]
IC: @[name]
Status: Investigating
ETA: TBD
Channel: #incident-YYYY-MM-DD
```

**Status Page:**
```
⚠️ SERVICE DISRUPTION

We're investigating reports of [issue].

Impact: [Description]
Started: [Time]
Status: Investigating
Updates: Every 30 minutes

Follow updates at [URL]
```

### Progress Update

**Every 30 minutes (P0) or 1 hour (P1):**
```
📊 UPDATE [HH:MM]

Status: [Investigating/Identified/Fixing/Monitoring]
Progress: [What we've learned/done]
Next Steps: [What's happening next]
ETA: [Updated estimate or "Still investigating"]
```

### Resolution Notification

**Slack:**
```
✅ INCIDENT RESOLVED

Duration: [X hours]
Root Cause: [Brief explanation]
Fix: [What was done]
Status: Monitoring

Post-mortem scheduled for [Date/Time]
Thanks team! 🙏
```

**Status Page:**
```
✅ RESOLVED

Service has been restored as of [Time].

Duration: [X hours Y minutes]
Root Cause: [Brief explanation]
Prevention: [What we're doing]

We apologize for the disruption.
Post-mortem: [Link when available]
```

---

## Escalation Matrix

### When to Escalate

**To Engineering Manager:**
- P0 incident
- P1 lasting >2 hours
- Security implications
- Need additional resources
- Need approval for risky fix

**To CTO:**
- P0 lasting >1 hour
- Data breach confirmed
- Major customer impact
- Media attention
- Legal implications

**To CEO:**
- Major PR crisis
- Legal action threatened
- Regulatory notification required
- Major business impact

### Escalation Contacts

**Phone Tree:**
1. On-call engineer → Engineering Manager
2. Engineering Manager → CTO
3. CTO → CEO

**Contact Methods:**
- Phone (fastest)
- Slack (backup)
- Email (last resort)

---

## Tools & Access

### Essential Tools

**Monitoring:**
- Sentry: https://sentry.io/[project]
- Supabase: https://app.supabase.com/project/[id]
- Status Page: [URL]

**Communication:**
- Slack: #incidents channel
- Email: incidents@schoolhub.africa
- Phone: On-call schedule

**Documentation:**
- Runbooks: /docs
- Post-mortems: /docs/post-mortems
- Incident log: [Internal system]

### Emergency Access

**Production Access:**
- Supabase: Via dashboard (admin access required)
- CDN: Via Vercel/Lovable dashboard
- DNS: Via domain registrar

**Credentials:**
- Stored in password manager
- Shared with authorized personnel only
- Rotated quarterly

---

## Common Incident Scenarios

### Scenario: Site Down (504 Gateway Timeout)

**Check:**
1. CDN status
2. Edge function health
3. Database connectivity
4. Recent deployments

**Fix:**
1. Rollback recent deployment if applicable
2. Restart edge functions
3. Scale up resources
4. Contact hosting provider if infrastructure issue

### Scenario: Authentication Broken

**Check:**
1. Supabase Auth status
2. JWT configuration
3. Database user_roles table
4. Recent auth code changes

**Fix:**
1. Verify Supabase project status
2. Check environment variables
3. Rollback auth-related changes
4. Clear user sessions if needed

### Scenario: Payment Processing Failing

**Check:**
1. Payment provider status (M-Pesa, Stripe)
2. Webhook endpoints
3. API credentials
4. Recent payment code changes

**Fix:**
1. Verify provider configuration
2. Check webhook signatures
3. Manual payment processing if needed
4. Rollback payment changes

### Scenario: Slow Performance

**Check:**
1. Database query performance
2. Connection pool utilization
3. CDN cache hit rate
4. Error rate spike

**Fix:**
1. Optimize slow queries
2. Increase connection pool
3. Clear/warm caches
4. Scale resources

---

## Post-Incident Actions

### Immediate (Within 24 hours)

- [ ] Confirm full resolution
- [ ] Remove temporary fixes
- [ ] Update monitoring/alerts
- [ ] Schedule post-mortem
- [ ] Thank responders

### Short-term (Within 1 week)

- [ ] Complete post-mortem
- [ ] Implement quick wins
- [ ] Update runbooks
- [ ] Test recovery procedures
- [ ] User feedback review

### Long-term (Within 1 month)

- [ ] Complete all action items
- [ ] System improvements
- [ ] Process improvements
- [ ] Training updates
- [ ] Prevention measures

---

## Incident Log

### Template

| Date | Severity | Duration | Root Cause | Impact | Post-Mortem |
|------|----------|----------|------------|--------|-------------|
| YYYY-MM-DD | P1 | 2h 15m | Deployment bug | 500 users | [Link] |

### Metrics to Track

- Mean Time To Detect (MTTD)
- Mean Time To Resolve (MTTR)
- Incidents per month
- Incident severity distribution
- Repeat incidents

### Goals

- MTTD: <5 minutes
- MTTR: <4 hours (P0), <8 hours (P1)
- Incidents: <2 per month (P0/P1)
- Repeat rate: <10%

---

## Contact Information

**24/7 On-Call:** [Phone number]
**Escalation:** engineering-manager@schoolhub.africa
**Security:** security@schoolhub.africa
**Support:** support@schoolhub.africa

**Vendor Support:**
- Supabase: support@supabase.com
- Vercel/Lovable: [Support portal]
- Stripe: https://support.stripe.com

---

## Continuous Improvement

### After Every Incident

1. Write post-mortem (no blame, focus on systems)
2. Identify root cause
3. Implement prevention measures
4. Update documentation
5. Share learnings with team

### Quarterly Review

- Review all incidents
- Identify patterns
- Update processes
- Improve monitoring
- Team training

---

**Last Updated:** November 7, 2025
**Next Review:** February 7, 2026

