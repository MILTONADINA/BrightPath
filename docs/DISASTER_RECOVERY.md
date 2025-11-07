# Disaster Recovery Plan

**Company:** SchoolHub Africa
**System:** BrightPath Multi-Tenant School Management System
**Version:** 1.0
**Date:** November 7, 2025
**Owner:** Engineering & DevOps Team

---

## 1. Executive Summary

This Disaster Recovery (DR) Plan outlines procedures to recover SchoolHub Africa operations in the event of a catastrophic failure. The plan ensures business continuity with minimal data loss and downtime.

**Key Metrics:**
- **RTO (Recovery Time Objective):** 4 hours
- **RPO (Recovery Point Objective):** 15 minutes
- **Maximum Tolerable Downtime:** 8 hours

---

## 2. Disaster Scenarios

### Critical Disasters (Activate Full DR)

1. **Complete Database Loss**
   - Primary database unrecoverable
   - Data corruption across all replicas
   - Ransomware attack encrypting database

2. **Data Center/Region Failure**
   - Supabase region completely unavailable
   - Extended outage (>1 hour)
   - Natural disaster affecting data center

3. **Security Breach**
   - Unauthorized access to production data
   - Data exfiltration detected
   - Compromised credentials/keys

4. **Application Failure**
   - Critical bug causing data loss
   - Deployment failure with no rollback
   - CDN failure affecting all users

### Major Incidents (Partial DR)

5. **Single Service Failure**
   - Email/SMS service down
   - Payment gateway unavailable
   - Storage service issues

6. **Performance Degradation**
   - Database overload
   - API timeouts
   - Memory leaks

---

## 3. Disaster Response Team

### Core Team

**Incident Commander:**
- Role: Engineering Manager
- Responsibilities: Overall coordination, decision-making, communication
- Contact: engineering-manager@schoolhub.africa

**Technical Lead:**
- Role: Senior DevOps Engineer
- Responsibilities: Technical execution, system recovery
- Contact: devops-lead@schoolhub.africa

**Database Specialist:**
- Role: Database Administrator
- Responsibilities: Database recovery, data integrity
- Contact: dba@schoolhub.africa

**Communication Lead:**
- Role: Customer Success Manager
- Responsibilities: User communication, status updates
- Contact: support@schoolhub.africa

### Extended Team

- Security Engineer (for security incidents)
- Frontend Engineer (for application issues)
- QA Engineer (for validation)
- Legal Counsel (for compliance/breach)

### On-Call Schedule

- **Primary:** DevOps rotation (weekly)
- **Secondary:** Engineering rotation (weekly)
- **Escalation:** Engineering Manager (24/7)

---

## 4. Activation Criteria

### Automatic Activation

DR plan automatically activates when:
- System unavailable >30 minutes
- Data loss detected affecting >100 records
- Security breach confirmed
- Critical alert from monitoring system

### Manual Activation

Incident Commander can activate DR for:
- Potential major incident
- Preventive failover
- Testing/drills

---

## 5. Recovery Procedures

### Phase 1: Assessment (0-15 minutes)

**Incident Commander Actions:**
1. **Declare Disaster** - Activate DR team
2. **Assess Scope** - Determine impact and severity
3. **Notify Stakeholders** - Internal team + key users
4. **Establish Communication** - War room channel

**Technical Team Actions:**
1. **Check System Status**
   ```bash
   # Health check
   curl https://schoolhub.africa/api/health

   # Database connectivity
   psql postgres://[connection-string] -c "SELECT 1;"

   # Check error rates in Sentry
   ```

2. **Identify Root Cause**
   - Review recent deployments
   - Check monitoring dashboards
   - Examine error logs
   - Consult alert timeline

3. **Estimate Recovery Time**
   - Determine recovery strategy
   - Calculate RTO based on backup size
   - Communicate ETA to stakeholders

### Phase 2: Containment (15-30 minutes)

**Prevent Further Damage:**
1. **Isolate Affected Systems**
   - Take application offline (maintenance mode)
   - Block affected accounts (if security breach)
   - Disable integrations if needed

2. **Preserve Evidence**
   - Take snapshots of logs
   - Export error reports
   - Document timeline
   - Screenshot error messages

3. **Notify Users**
   - Update status page
   - Send notification email
   - Post on social media

**Status Page Template:**
```
⚠️ SERVICE DISRUPTION

We're experiencing technical difficulties and are working to restore service.

Estimated restoration: [TIME]
Last update: [TIMESTAMP]

We apologize for the inconvenience. Updates will be posted every 30 minutes.
```

### Phase 3: Recovery (30 minutes - 4 hours)

**Choose Recovery Strategy:**

**Strategy A: Point-in-Time Recovery (30-60 min)**
- Use for: Data corruption, accidental deletion
- Restore to last known good state
- Minimal data loss (<15 minutes)

**Strategy B: Full Backup Restore (2-4 hours)**
- Use for: Complete database loss
- Restore from latest full backup
- Possible data loss up to RPO

**Strategy C: Failover to Standby (1-2 hours)**
- Use for: Primary region failure
- Switch to backup region/instance
- Requires pre-configured standby

**Execute Recovery:**

For detailed steps, see `BACKUP_RECOVERY.md` sections 2 & 3.

**Key Steps:**
1. Initiate backup restoration
2. Monitor recovery progress
3. Validate data integrity
4. Update application configuration
5. Redeploy application
6. Test critical functions

### Phase 4: Validation (30-60 minutes)

**System Validation Checklist:**

- [ ] Database accessible and responding
- [ ] All tables present with expected row counts
- [ ] RLS policies active
- [ ] Functions and triggers operational
- [ ] Application connects successfully
- [ ] Health check passing

**Application Validation:**

- [ ] User authentication works
- [ ] Student data accessible
- [ ] Grades viewable
- [ ] Fee payments processing
- [ ] Communication sending
- [ ] Reports generating
- [ ] All integrations functioning

**Data Integrity Checks:**

```sql
-- Check critical table counts
SELECT 'students' AS table_name, COUNT(*) AS count FROM students
UNION ALL
SELECT 'staff', COUNT(*) FROM staff
UNION ALL
SELECT 'invoices', COUNT(*) FROM invoices
UNION ALL
SELECT 'payments', COUNT(*) FROM payments
UNION ALL
SELECT 'grades', COUNT(*) FROM grades;

-- Verify recent transactions
SELECT MAX(created_at) AS latest_record FROM students;
SELECT MAX(created_at) AS latest_payment FROM payments;
```

### Phase 5: Communication & Handover (ongoing)

**User Communication:**

1. **Service Restored** announcement
   ```
   ✅ SERVICE RESTORED

   Our systems are back online as of [TIME].

   Impact: [BRIEF DESCRIPTION]
   Duration: [X hours Y minutes]

   We apologize for the disruption. All data has been verified as intact.

   If you experience any issues, please contact support.
   ```

2. **Follow-up Email** (within 24 hours)
   - Detailed explanation
   - Actions taken to prevent recurrence
   - Offer support if issues persist

**Team Handover:**
- Document all actions taken
- Create post-mortem ticket
- Schedule post-mortem meeting (within 48 hours)
- Update runbooks with lessons learned

---

## 6. Post-Disaster Actions

### Immediate (Within 24 hours)

- [ ] Complete post-mortem document
- [ ] Identify root cause
- [ ] List all impacted users
- [ ] Calculate actual data loss (if any)
- [ ] Review team response effectiveness

### Short-term (Within 1 week)

- [ ] Implement preventive measures
- [ ] Update DR procedures
- [ ] Test backup integrity
- [ ] Review monitoring alerts (were they effective?)
- [ ] Conduct team debrief

### Long-term (Within 1 month)

- [ ] Infrastructure improvements
- [ ] Enhanced monitoring
- [ ] Additional redundancy
- [ ] Process improvements
- [ ] Training updates

---

## 7. Disaster Prevention

### Proactive Measures

**Monitoring & Alerting:**
- Real-time error tracking (Sentry)
- Database performance monitoring (Supabase)
- Uptime monitoring (external service)
- Business metrics dashboards

**Regular Maintenance:**
- Weekly dependency updates
- Monthly backup tests
- Quarterly DR drills
- Annual security audits

**Code Quality:**
- Comprehensive testing (70%+ coverage)
- Code review requirements
- Automated CI/CD checks
- Staging environment validation

**Access Controls:**
- Principle of least privilege
- Regular access reviews
- MFA for privileged accounts
- Audit logging

---

## 8. Communication Plan

### Internal Communication

**During Incident:**
- Slack: #incident-response channel
- Email: engineering@schoolhub.africa
- Phone: Conference bridge for critical issues

**Status Updates:**
- Every 30 minutes during active recovery
- Immediate updates for major changes

### External Communication

**Status Page:**
- URL: https://status.schoolhub.africa (if available)
- Update frequency: Every 30 minutes minimum

**User Notifications:**
- Email: All administrators
- SMS: Critical alerts only
- In-app: System banner

**Media/Press:**
- All external communication via CEO/CTO only
- Prepared statements for major incidents

---

## 9. DR Testing Schedule

### Quarterly DR Drills

**Q1 (January):** Database corruption scenario
**Q2 (April):** Complete region failure
**Q3 (July):** Security breach scenario
**Q4 (October):** Application failure scenario

**Drill Format:**
1. **Preparation** (1 hour)
   - Brief team on scenario
   - Prepare test environment
   - Set success criteria

2. **Execution** (2-3 hours)
   - Simulate disaster
   - Follow DR procedures
   - Document actions and times

3. **Debrief** (1 hour)
   - Review performance
   - Identify gaps
   - Update procedures
   - Assign follow-up tasks

---

## 10. Business Impact Analysis

### Critical Functions

| Function | Impact if Down | Max Downtime | Priority |
|----------|----------------|--------------|----------|
| Authentication | Students/staff can't log in | 1 hour | P0 |
| Grade Access | Parents can't view grades | 4 hours | P1 |
| Fee Payments | Revenue loss | 2 hours | P0 |
| Attendance | Daily operations disrupted | 8 hours | P2 |
| Communication | Can't send messages | 4 hours | P1 |
| Reports | Analytics unavailable | 24 hours | P3 |

### Financial Impact

**Downtime Costs:**
- Lost revenue: ~$100/hour (payment processing)
- Reputation damage: Difficult to quantify
- SLA penalties: Per contract terms
- Recovery costs: $500-2000 per incident

**Mitigation:**
- Insurance coverage for data loss
- SLA terms with Supabase
- Customer goodwill gestures

---

## 11. Third-Party Dependencies

### Critical Dependencies

**Supabase:**
- **SLA:** 99.9% uptime guarantee
- **Support:** Priority support on Pro plan
- **Failover:** Multi-zone replication
- **Contact:** support@supabase.com

**CDN Provider (Vercel/Lovable):**
- **SLA:** 99.99% uptime
- **Failover:** Global edge network
- **Rollback:** Instant via dashboard

**Email Provider (Resend):**
- **Fallback:** Queue for later delivery
- **SLA:** 99.9% uptime
- **Contact:** support@resend.com

**SMS Provider (Africa's Talking):**
- **Fallback:** Queue for later delivery
- **SLA:** 99% uptime
- **Contact:** support@africastalking.com

### Dependency Failure Handling

**If Supabase is down:**
- Application enters offline mode
- Use cached data
- Queue writes for sync
- Notify users of limited functionality

**If email/SMS is down:**
- Queue messages
- Use alternative channel
- Notify admins
- Process queue when service restored

**If payment gateway is down:**
- Show maintenance message
- Queue payment attempts
- Offer alternative methods
- Process when service restored

---

## 12. Legal & Compliance

### Notification Requirements

**GDPR (if applicable):**
- Data breach: Notify within 72 hours
- Supervisory authority + affected users
- Document in breach register

**Kenya Data Protection Act:**
- Data breach: Notify Data Commissioner
- Timeline: As soon as reasonably possible
- Include remediation steps

### Required Documentation

- [ ] Incident timeline
- [ ] Root cause analysis
- [ ] Data impact assessment
- [ ] Remediation actions
- [ ] Prevention measures
- [ ] User notifications sent

---

## 13. Insurance & Liability

### Cyber Insurance Coverage

- **Policy:** [To be configured]
- **Coverage:** Data breach, business interruption, cyber extortion
- **Limits:** [To be determined]
- **Deductible:** [To be determined]

**Contact:** insurance-provider@example.com

### User Agreements

- Review SLA terms in user agreements
- Understand liability limits
- Ensure indemnification clauses
- Maintain adequate insurance

---

## 14. DR Plan Maintenance

### Update Triggers

Update this plan when:
- New critical systems added
- Team structure changes
- RTO/RPO requirements change
- After each DR drill
- After actual disaster
- Annually (minimum)

### Review Schedule

- **Monthly:** Quick review by DR team lead
- **Quarterly:** Full team review + drill
- **Annually:** Executive review + external audit

---

## 15. Appendix: Quick Reference Card

```
╔════════════════════════════════════════════════╗
║       DISASTER RECOVERY QUICK REFERENCE        ║
╠════════════════════════════════════════════════╣
║ EMERGENCY CONTACTS                             ║
║ DevOps: devops@schoolhub.africa                ║
║ On-Call: +254-XXX-XXXXXX                       ║
║ Supabase: support@supabase.com                 ║
╠════════════════════════════════════════════════╣
║ RECOVERY STEPS                                 ║
║ 1. Assess & declare disaster                   ║
║ 2. Notify team & users                         ║
║ 3. Identify recovery point                     ║
║ 4. Execute recovery procedure                  ║
║ 5. Validate data integrity                     ║
║ 6. Resume operations                           ║
║ 7. Post-mortem                                 ║
╠════════════════════════════════════════════════╣
║ KEY METRICS                                    ║
║ RTO: 4 hours | RPO: 15 minutes                 ║
║ Max Downtime: 8 hours                          ║
╚════════════════════════════════════════════════╝
```

**Print this card and keep it accessible to the team.**

---

**Classification:** CONFIDENTIAL - Internal Use Only
**Distribution:** Engineering Team, Management, On-Call Personnel

---

**Last Updated:** November 7, 2025
**Next Review:** February 7, 2026
**Approved By:** CTO

