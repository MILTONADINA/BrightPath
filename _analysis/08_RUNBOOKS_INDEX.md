# Runbooks Index

**Last Updated**: 2025-10-25  
**Owner**: DevOps & Security Team

---

## Purpose

This index provides quick navigation to all operational runbooks and incident response procedures for the school management system. Each runbook addresses specific failure scenarios with actionable steps for detection, containment, recovery, and prevention.

---

## Available Runbooks

### 1. Incident Response Framework
**Location**: [/docs/INCIDENT_RESPONSE.md](/docs/INCIDENT_RESPONSE.md)  
**Type**: General Framework  
**Coverage**:
- Severity matrix (P0-P3)
- On-call contact tree
- Communication templates
- Postmortem template
- Monitoring & alerting setup

**Use When**: Starting any incident response, need severity classification, or writing postmortem

---

### 2. Detailed Incident Runbooks
**Location**: [/docs/INCIDENT_RUNBOOKS.md](/docs/INCIDENT_RUNBOOKS.md)  
**Type**: Tactical Playbooks  
**Coverage**: 5 critical incident scenarios

#### Runbook A: Webhook Replay/Abuse
- **Severity**: P0-P1
- **RTO**: 30 minutes
- **Scenarios**: 
  - Duplicate payment webhooks
  - HMAC signature failures
  - High-volume webhook attacks
  - Payment replay attempts
- **Owner**: DevOps Lead

#### Runbook B: Payment Provider Outage
- **Severity**: P0
- **RTO**: 1 hour
- **Scenarios**:
  - M-Pesa API failures
  - Stripe service degradation
  - Webhook callback interruptions
  - Payment processing down
- **Owner**: DevOps Lead + Finance Manager

#### Runbook C: RLS Breach or Misconfiguration
- **Severity**: P0
- **RTO**: 15 minutes
- **Scenarios**:
  - Cross-tenant data exposure
  - Missing RLS policies
  - Permission violations
  - Unauthorized data access
- **Owner**: Security Engineer + DevOps Lead

#### Runbook D: Failed DB Migration / Rollback
- **Severity**: P0-P1
- **RTO**: 2 hours
- **Scenarios**:
  - Broken migrations
  - Schema corruption
  - Data integrity violations
  - Need for rollback or point-in-time recovery
- **Owner**: Database Administrator + Backend Lead

#### Runbook E: Suspected PII Exposure
- **Severity**: P0
- **RTO**: 1 hour (containment), 72 hours (notification)
- **Scenarios**:
  - Personal data leaked
  - Cross-tenant PII access
  - Public exposure of sensitive data
  - GDPR/CCPA breach events
- **Owner**: Security Officer + Legal Counsel

---

## Quick Reference

### By Symptom

| Symptom | Runbook | Page |
|---------|---------|------|
| Duplicate payments received | A - Webhook Replay | [Link](/docs/INCIDENT_RUNBOOKS.md#runbook-a-webhook-replayabuse) |
| Payment method unavailable | B - Payment Outage | [Link](/docs/INCIDENT_RUNBOOKS.md#runbook-b-payment-provider-outage) |
| User sees wrong tenant data | C - RLS Breach | [Link](/docs/INCIDENT_RUNBOOKS.md#runbook-c-rls-breach-or-misconfiguration) |
| "Relation does not exist" errors | D - Failed Migration | [Link](/docs/INCIDENT_RUNBOOKS.md#runbook-d-failed-db-migration--rollback) |
| Unauthorized data access report | E - PII Exposure | [Link](/docs/INCIDENT_RUNBOOKS.md#runbook-e-suspected-pii-exposure) |
| M-Pesa callbacks stopped | B - Payment Outage | [Link](/docs/INCIDENT_RUNBOOKS.md#runbook-b-payment-provider-outage) |
| RLS disabled on table | C - RLS Breach | [Link](/docs/INCIDENT_RUNBOOKS.md#runbook-c-rls-breach-or-misconfiguration) |
| Invoice overpayment detected | A - Webhook Replay | [Link](/docs/INCIDENT_RUNBOOKS.md#runbook-a-webhook-replayabuse) |
| Stripe checkout fails | B - Payment Outage | [Link](/docs/INCIDENT_RUNBOOKS.md#runbook-b-payment-provider-outage) |
| Migration breaks app | D - Failed Migration | [Link](/docs/INCIDENT_RUNBOOKS.md#runbook-d-failed-db-migration--rollback) |

### By Technology

| Component | Related Runbooks |
|-----------|-----------------|
| **Supabase Edge Functions** | A (Webhook), B (Payment), D (Migration) |
| **Database (PostgreSQL)** | C (RLS), D (Migration), E (PII) |
| **Row Level Security (RLS)** | C (RLS Breach) |
| **Payment Providers** | A (Webhook), B (Outage) |
| **M-Pesa Integration** | A (Webhook), B (Outage) |
| **Stripe Integration** | A (Webhook), B (Outage) |
| **Authentication** | C (RLS), E (PII) |
| **API Endpoints** | C (RLS), E (PII) |

### By Compliance Requirement

| Regulation | Related Runbook | Key Requirement |
|------------|----------------|-----------------|
| **GDPR** | E - PII Exposure | 72-hour breach notification |
| **CCPA** | E - PII Exposure | Expedient user notification |
| **FERPA** | E - PII Exposure | Education record protection |
| **PCI DSS** | A - Webhook, B - Payment | Secure payment processing |
| **SOC 2** | All | Audit trail and controls |

---

## Incident Response Workflow

```
┌─────────────────────────────────────────────┐
│  1. DETECT                                  │
│     - Monitoring alert                      │
│     - User report                           │
│     - Audit log anomaly                     │
└──────────────────┬──────────────────────────┘
                   ↓
┌─────────────────────────────────────────────┐
│  2. CLASSIFY                                │
│     - Determine severity (P0-P3)            │
│     - Identify runbook to use               │
│     - Notify on-call engineer               │
└──────────────────┬──────────────────────────┘
                   ↓
┌─────────────────────────────────────────────┐
│  3. TRIAGE (follow runbook)                 │
│     - Verify symptoms                       │
│     - Assess impact scope                   │
│     - Identify root cause                   │
│     - Update status page                    │
└──────────────────┬──────────────────────────┘
                   ↓
┌─────────────────────────────────────────────┐
│  4. CONTAIN (follow runbook)                │
│     - Stop data leak / disable vulnerable   │
│     - Implement workaround                  │
│     - Preserve evidence                     │
│     - Communicate to stakeholders           │
└──────────────────┬──────────────────────────┘
                   ↓
┌─────────────────────────────────────────────┐
│  5. RECOVER (follow runbook)                │
│     - Apply fix                             │
│     - Test thoroughly                       │
│     - Monitor for recurrence                │
│     - Restore full service                  │
└──────────────────┬──────────────────────────┘
                   ↓
┌─────────────────────────────────────────────┐
│  6. POSTMORTEM (use checklist)              │
│     - Document timeline                     │
│     - Analyze root cause                    │
│     - Create action items                   │
│     - Update runbooks                       │
└─────────────────────────────────────────────┘
```

---

## Training & Drills

### Required Training

| Role | Runbooks Required | Frequency |
|------|------------------|-----------|
| **On-Call Engineer** | All runbooks | Quarterly review |
| **DevOps Team** | A, B, C, D | Quarterly review |
| **Security Team** | C, E | Quarterly review |
| **Backend Engineers** | D | Annual + new migration training |
| **Finance Team** | B | Annual |
| **Legal/Compliance** | E | Annual |

### Drill Schedule

- **Monthly**: Tabletop walkthrough of 1 random runbook
- **Quarterly**: Simulated P1 incident (pre-production)
- **Bi-Annual**: Full P0 simulation (with external audit)
- **After P0 Incident**: Immediate team retrospective + runbook update

### Drill Scenarios

1. **Webhook Attack Drill** (Runbook A)
   - Simulate 1000 webhook requests/min with duplicate transaction refs
   - Practice containment steps
   - Verify idempotency implementation
   - Time: 30 minutes

2. **Payment Outage Drill** (Runbook B)
   - Disable M-Pesa test environment
   - Enable manual payment recording
   - Process retry queue
   - Time: 45 minutes

3. **RLS Failure Drill** (Runbook C)
   - Disable RLS on test table
   - Detect via monitoring
   - Execute containment
   - Restore policies
   - Time: 20 minutes

4. **Migration Rollback Drill** (Runbook D)
   - Deploy breaking migration to staging
   - Execute rollback procedure
   - Verify data integrity
   - Time: 60 minutes

5. **PII Breach Simulation** (Runbook E)
   - Simulate cross-tenant data access
   - Practice notification process
   - Draft regulatory report
   - Time: 90 minutes

---

## Runbook Maintenance

### Update Triggers

Runbooks MUST be updated when:
- [ ] New payment provider integrated
- [ ] Major architectural change (e.g., new database, auth system)
- [ ] Compliance regulation changes
- [ ] Post-incident review identifies gaps
- [ ] New critical table/feature added
- [ ] Third-party service changes (Supabase, Stripe, M-Pesa)
- [ ] Contact information changes

### Review Checklist

For each runbook review:
- [ ] Verify all commands/queries still work
- [ ] Test emergency contacts (phone/email)
- [ ] Confirm SLAs are achievable
- [ ] Update to reflect infrastructure changes
- [ ] Add lessons from recent incidents
- [ ] Validate against current codebase
- [ ] Check compliance requirements (GDPR, CCPA, etc.)
- [ ] Verify backup/restore procedures

### Version Control

- All runbooks stored in `/docs/` directory
- Changes tracked via Git
- Major updates require team review
- Post-incident updates mandatory within 7 days
- Quarterly review scheduled

---

## Related Documentation

- [SECURITY.md](/SECURITY.md) - Security policies and vulnerability reporting
- [PRODUCTION_READINESS_AUDIT.md](/PRODUCTION_READINESS_AUDIT.md) - Production readiness checklist
- [docs/MONITORING.md](/docs/MONITORING.md) - Monitoring and alerting setup (if exists)
- [supabase/migrations/](/supabase/migrations/) - Database migration history

---

## Emergency Command Reference

### Supabase CLI

```bash
# View Edge Function logs
supabase functions logs <function-name> --tail

# Deploy function
supabase functions deploy <function-name>

# Database access
supabase db remote print-url
psql $(supabase db remote print-url)

# Run migration
supabase db push

# List projects
supabase projects list
```

### Database Quick Checks

```sql
-- Check RLS status
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public' 
ORDER BY tablename;

-- Check recent activities
SELECT * FROM activities 
ORDER BY created_at DESC 
LIMIT 20;

-- Check payment status
SELECT status, COUNT(*) 
FROM payments 
WHERE created_at > now() - interval '1 hour'
GROUP BY status;
```

### System Health

```bash
# API health check
curl https://<project>.supabase.co/rest/v1/health

# Edge function health
curl https://<project>.supabase.co/functions/v1/health

# Check Supabase status
curl https://status.supabase.com/api/v2/status.json
```

---

## Escalation Matrix

| Incident Type | Initial Owner | Escalate After | Escalate To |
|--------------|---------------|----------------|-------------|
| Webhook Replay | On-Call Engineer | 30 min | DevOps Lead |
| Payment Outage | On-Call Engineer | 1 hour | DevOps Lead + CTO |
| RLS Breach | Security Engineer | 15 min | CTO + Legal |
| Failed Migration | Backend Engineer | 2 hours | DevOps Lead + DBA |
| PII Exposure | Security Officer | Immediate | CTO + Legal + DPO |

**Critical Escalation**: Any P0 incident unresolved after 2 hours escalates to CTO and executive team.

---

## Document Metadata

- **Created**: 2025-10-25
- **Last Updated**: 2025-10-25
- **Version**: 1.0
- **Owner**: DevOps Team
- **Reviewers**: Security Team, Engineering Management
- **Next Review**: 2026-01-25 (Quarterly)

---

## Feedback

Found an issue with a runbook or have suggestions for improvement?

1. Create incident report: [INCIDENT_TEMPLATE.md]
2. Email: devops@school.example.com
3. Slack: #incidents channel
4. Post-incident review will update runbooks within 7 days

---

*This is a living document. Continuous improvement through incident learning is critical for operational excellence.*
