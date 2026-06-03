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
