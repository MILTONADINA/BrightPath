# Incident Response Plan

**Document Version:** 1.0  
**Last Updated:** December 18, 2025  
**Owner:** Infrastructure & Security Team

---

## 1. Overview

This document outlines BrightPath's incident response procedures to minimize downtime, protect data, and ensure rapid recovery from security, performance, or operational incidents.

### 1.1 Incident Classification

| Severity          | Description                                               | Response Time   | Examples                                                      |
| ----------------- | --------------------------------------------------------- | --------------- | ------------------------------------------------------------- |
| **P0 - Critical** | Complete system outage, data breach, payment failure      | \u003c 15 min   | Database down, M-Pesa integration failure, security breach    |
| **P1 - High**     | Major feature degradation, significant performance impact | \u003c 1 hour   | Slow queries, authentication issues, partial payment failures |
| **P2 - Medium**   | Minor feature issues, isolated bugs                       | \u003c 4 hours  | UI bugs, report generation failures, notification delays      |
| **P3 - Low**      | Cosmetic issues, feature requests                         | \u003c 24 hours | Typos, minor layout issues                                    |

---

## 2. Incident Response Team

### 2.1 Roles and Responsibilities

**Incident Commander (IC)**

- Overall incident coordination
- Communication with stakeholders
- Decision-making authority
- Declares incident resolution

**Technical Lead**

- Technical investigation and mitigation
- Coordinates engineering response
- Reviews and approves fixes

**Communications Lead**

- Status page updates
- User communication
- Internal notifications
- Post-incident communication

**On-Call Engineer**

- First responder
- Initial triage and assessment
- Implements fixes under Technical Lead guidance

### 2.2 On-Call Rotation

- **Primary On-Call**: 24/7 availability, responds within 15 minutes
- **Secondary On-Call**: Backup if primary unavailable
- **Escalation**: To Technical Lead if incident > 30 minutes unresolved
- **Rotation Schedule**: Weekly rotation, documented in [PagerDuty/Calendar]

---

## 3. Incident Response Workflow

```mermaid
graph TD
    A[Incident Detected] --> B{Severity Assessment}
    B -->|P0/P1| C[Page On-Call Immediately]
    B -->|P2/P3| D[Create Ticket]

    C --> E[Incident Commander Assigned]
    E --> F[Assemble Response Team]
    F --> G[Investigate & Diagnose]

    G --> H[Implement Mitigation]
    H --> I{Issue Resolved?}
    I -->|No| G
    I -->|Yes| J[Monitor for Stability]

    J --> K{Stable for 30 min?}
    K -->|No| G
    K -->|Yes| L[Declare Resolution]

    L --> M[Post-Incident Review]
    M --> N[Document Learnings]
    N --> O[Implement Preventive Measures]
```

---

## 4. Detection Methods

### 4.1 Automated Monitoring

- **UptimeRobot**: Website availability checks (1-minute intervals)
- **Sentry**: Error tracking and performance monitoring
- **Grafana**: Metrics and alerting (CPU, memory, response times)
- **Supabase**: Database performance and connection pooling

### 4.2 User Reports

- Email: support@brightpath.education
- In-app feedback widget
- Phone hotline: [To be added]

### 4.3 Internal Discovery

- Team reports via Slack `#incidents` channel
- Manual system checks
- Scheduled health checks

---

## 5. Response Procedures

### 5.1 Immediate Actions (First 5 Minutes)

1. **Acknowledge alert** in PagerDuty/monitoring system
2. **Assess severity** using classification table
3. **Create incident ticket** in [ticketing system]
4. **Notify team** in #incidents Slack channel
5. **Begin investigation** using relevant runbook

### 5.2 During Incident

1. **Update status page** every 30 minutes
2. **Post updates** in #incidents channel
3. **Document actions** in incident ticket
4. **Escalate if needed** after 30 minutes without progress
5. **Communicate** with affected users if impacting >10% of users

### 5.3 Resolution

1. **Implement fix** and deploy
2. **Monitor metrics** for 30 minutes
3. **Verify user impact** resolved
4. **Update status page** to "Resolved"
5. **Schedule post-incident review** within 48 hours

---

## 6. Communication Templates

### 6.1 Initial Incident Notification

```
Subject: [Incident] BrightPath [Feature] Experiencing Issues

We are currently investigating reports of [issue description].
Our team is actively working on a resolution.

Status: Investigating
Impact: [High/Medium/Low]
Affected Services: [list]

We will provide updates every 30 minutes.

For support, contact support@brightpath.education
```

### 6.2 Resolution Notification

```
Subject: [Resolved] BrightPath [Feature] Incident

The recent incident affecting [feature] has been resolved as of [time].

Root Cause: [brief explanation]
Duration: [X hours Y minutes]
Impact: [description]

We apologize for any inconvenience. A detailed post-incident report
will be published within 48 hours.

Thank you for your patience.
```

---

## 7. Post-Incident Review (PIR)

### 7.1 Timeline

- Schedule within 48 hours of resolution
- Duration: 1 hour
- Attendees: IC, Technical Lead, affected team members

### 7.2 PIR Template

**Incident Summary**

- Date/Time: [start - end]
- Duration: [X hours]
- Severity: [P0/P1/P2/P3]
- Impacted Users: [number/%]

**Timeline** (use timestamps)

- Detection
- Response started
- Mitigation implemented
- Resolution
- Monitoring confirmed stability

**Root Cause**

- Technical root cause
- Process/human factors
- Why detection took X minutes

**What Went Well**

- Quick detection
- Effective communication
- Good documentation

**What Went Wrong**

- Delayed response
- Inadequate monitoring
- Missing runbook

**Action Items**

- [ ] Preventive measure 1 (Owner, Due Date)
- [ ] Improve monitoring (Owner, Due Date)
- [ ] Update runbook (Owner, Due Date)

---

## 8. Runbooks

All runbooks are located in `/docs/runbooks/`:

1. [Database Performance Issues](./runbooks/database-performance.md)
2. [M-Pesa Payment Failures](./runbooks/mpesa-failures.md)
3. [Authentication Outages](./runbooks/auth-outage.md)
4. [High CPU/Memory Usage](./runbooks/resource-usage.md)
5. [Security Breach Response](./runbooks/security-breach.md)
6. [Deployment Rollback](./runbooks/deployment-rollback.md)

### 8.1 Release profile recovery and game day (feature 11 FR-007, `BP-RELEASE-RECOVERY-001`)

**Status:** ADR-007 (signed operation-level release authority) is PROPOSED, not accepted. No signer, key, algorithm, emergency-disable role or recovery role is named yet. The authorities below are capability names from `backend/src/common/release-recovery/failure-catalogue.ts`. They are not people or roles. Until ADR-007 is accepted the backend ships no profile source and no signature verifier, so country-profile selection and catalogue publication answer `503 RELEASE.AUTHORITY.UNAVAILABLE` (`backend/src/settings/country-profiles-release.helper.ts`). This section is the procedure for when that authority exists, and for game days run against fixtures before then.

**Invariants that hold for every row:**

- Any missing, expired, not-yet-effective, invalidly signed, rolled-back, schema-incompatible or catalogue-mismatched profile exposes **no** executable operation. Users see the honest state "Service paused for this school" (`SERVICE_PAUSED`).
- A control plane that is unreachable or unknown is **never** treated as a healthy profile. A portal that looks healthy does not suppress the outage alert.
- The emergency path is narrower than ordinary promotion. It can only remove operations, never add them. It carries a review-by instant and stays in force, marked review-required, when that instant passes.
- Recovery restores only the one intended, compatible artifact/profile pair (`planStagedRecovery`). It never resurrects a REVOKED, EXPIRED or SUPERSEDED manifest. It never enables an operation the known-good pair did not enable. It keeps the known-good trust root until a restoration receipt exists.
- Receipts are append-only. Business and audit history are never erased or rewritten.
- Responses: an unadmitted operation answers `404 RELEASE.OPERATION.DISABLED` (not retryable). While the authority itself is unavailable, the response is `503 RELEASE.AUTHORITY.UNAVAILABLE` (retryable). Clients discriminate by `code`. Each denial is logged with operation id, refusal and metric, and with no payload.

**Signals:** `profile_invalid_or_expired_total` (page when the value is above 0 in production) and `profile_rollback_refused_total`. Logs carry `release.operation.denied operation=<id> refusal=<reason> metric=<name> authority_unavailable=<bool>`.

| # | Failure | Detection signal | Authority | Bounded containment | Reconciliation | Rollback / forward decision | Notice (user / operator) | Receipt |
|---|---------|------------------|-----------|---------------------|----------------|-----------------------------|--------------------------|---------|
| 1 | Suspension | Bad rollout signal for the exact manifest and scope; `profile_invalid_or_expired_total` | `EMERGENCY_SUSPENSION_AUTHORITY` | `ENABLED -> SUSPENDED` for that manifest and scope only | In-flight effects resolved by their existing intent/effect id | Roll forward or back per the rehearsed plan | "Service paused for this school" / page on metric > 0 | `PROFILE_TRANSITION_RECEIPT` |
| 2 | Emergency disable | Operator-declared incident on named operations | `EMERGENCY_SUSPENSION_AUTHORITY` | Remove only the named operations; never add; review-by instant required | Least-privilege reconciliation of already-admitted effects | Restore through an admitted successor pair | Affected operations denied / incident notice with review-by | `EMERGENCY_ACTION_RECEIPT` |
| 3 | Manifest or key compromise | Verifier refusal or key-registry compromise signal; `profile_invalid_or_expired_total` | `COMPROMISE_RECOVERY_ROOT_AUTHORITY` | Emergency suspension; new admissions under the affected key prevented | Least-privilege reconciliation; evidence preserved; key repair | Restore through an admitted successor pair signed under a repaired key; keep the known-good trust root | "Service paused" / compromise incident notice | `COMPROMISE_RECOVERY_RECEIPT` |
| 4 | Corrupt catalogue | Catalogue digest mismatch at admission or readiness | `COMPROMISE_RECOVERY_ROOT_AUTHORITY` | No executable operation for the mismatched pair; readiness fails before traffic | Catalogue repaired from the reviewed build receipt | Restore through an admitted successor pair | "Service paused" / readiness failure notice | `COMPROMISE_RECOVERY_RECEIPT` |
| 5 | Partial deployment | Mixed artifact digests in one scope | `ORDINARY_PROMOTION_AUTHORITY` | Operations on incompatible instances denied | Converge every instance to one compatible pair | Roll forward or back per the rehearsed plan | Affected operations denied / deployment incident notice | `DEPLOYMENT_RECOVERY_RECEIPT` |
| 6 | Migration failure | Migration step failed or is incompatible with the profile schema | `ORDINARY_PROMOTION_AUTHORITY` | Operations that depend on the migration denied | Expand/contract step repaired; data never rewritten | Roll forward or back per the rehearsed plan | Affected operations denied / deployment incident notice | `DEPLOYMENT_RECOVERY_RECEIPT` |
| 7 | Configuration drift | Runtime configuration differs from the profile | `ORDINARY_PROMOTION_AUTHORITY` | Drifted operations denied; no cached allow reused | Declared configuration restored | Roll forward or back per the rehearsed plan | Affected operations denied / drift incident notice | `DEPLOYMENT_RECOVERY_RECEIPT` |
| 8 | Lost activation response | A transition request has no receipt | `LEAST_PRIVILEGE_RECONCILIATION_AUTHORITY` | Last committed state retained; the decision is not repeated | Look up by the same intent/effect id (`reconcileLostActivationResponse`) | Resolve to exactly the committed prior or new state; never reapply the transition | None / indeterminate transitions listed for review | `LOST_RESPONSE_RECONCILIATION_RECEIPT` |
| 9 | Control-plane outage | State check reports the control plane UNREACHABLE or UNKNOWN; `profile_invalid_or_expired_total` | `LEAST_PRIVILEGE_RECONCILIATION_AUTHORITY` | New business effects denied (`503 RELEASE.AUTHORITY.UNAVAILABLE`) | Narrow reconciliation of existing initiated payments only (`decideInitiatedPaymentRecovery`). Allowed actions: late-callback authentication, provider status query, factual outcome, reservation release/retain, incident notice. None of them creates a new effect | Hold denied until the authority is restored | "Service paused" / the outage alert is never suppressed | `CONTROL_PLANE_OUTAGE_RECEIPT` |

**Game day (`ProfileRecoveryExercise`, BP-RELEASE-AC-010).** Run against staging or fixtures. Never use the only known-good trust root.

1. Record `exercise_id`, `profile_id`, `started_at`, the approved operation set, and the business and audit history counts before the exercise starts.
2. Introduce each of the 9 failures above in turn. For each one, confirm that the detection signal fires, that no unapproved operation becomes executable, and that the control plane is reported `UNHEALTHY` while it is unreachable.
3. Complete the phases in this order, keeping a receipt id and timestamp for each: `DETECTION`, `EMERGENCY_SUSPENSION`, `LEAST_PRIVILEGE_RECONCILIATION`, `KEY_CATALOGUE_REPAIR`, `KNOWN_GOOD_RECOVERY`, `USER_OPERATOR_NOTICE`, `RESTORATION`.
4. Send the user notice and the operator notice.
5. Record the operations enabled during and after the exercise, and the history counts after it.
6. Validate the record with `validateProfileRecoveryExercise`. The exercise passes only with zero errors. Fail it if an unapproved operation was enabled, if business or audit history shrank, if a notice is missing, if the control-plane outage was not exercised, or if an unavailable control plane was reported as healthy.
7. File the exercise record and receipts with the incident. Rotate or repair anything that the exercise proved weak by publishing a new version. Never edit a published version.

**Rollback refused** (`profile_rollback_refused_total`): do not lower the anti-rollback high-water mark. Restoring old behaviour requires an admitted successor manifest with a higher sequence that enables no new operation.

---

## 9. Tools and Access

### 9.1 Required Access

- **Supabase Dashboard**: Database, logs, functions
- **Vercel/Hosting Dashboard**: Deployments, logs
- **Sentry**: Error tracking
- **GitHub**: Code repository, deployments
- **PagerDuty**: Alert management
- **Slack**: #incidents channel

### 9.2 Emergency Contacts

| Role          | Name   | Phone   | Email   |
| ------------- | ------ | ------- | ------- |
| Tech Lead     | [Name] | [Phone] | [Email] |
| CTO/VP Eng    | [Name] | [Phone] | [Email] |
| Security Lead | [Name] | [Phone] | [Email] |
| Support Lead  | [Name] | [Phone] | [Email] |

---

## 10. Continuous Improvement

- **Monthly Review**: Analyze incident trends
- **Quarterly Training**: Incident response drills
- **Runbook Updates**: After each incident
- **Tool Evaluation**: Quarterly review of monitoring tools

---

**Document Control**

- **Maintained By**: Infrastructure Team
- **Review Frequency**: Quarterly
- **Next Review Date**: March 18, 2026
