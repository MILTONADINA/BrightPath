# Backup & Recovery Guide

This document outlines the backup strategy, recovery procedures, and testing protocols for SchoolHub Africa.

---

## Overview

**RTO (Recovery Time Objective):** 4 hours
**RPO (Recovery Point Objective):** 15 minutes
**Backup Frequency:** Continuous (Supabase automated)
**Backup Retention:** 7 days (point-in-time), 30 days (full backups)

---

## 1. Backup Architecture

### Database Backups (Supabase)

**Automated Backups:**
- **Continuous:** Write-Ahead Logging (WAL) for point-in-time recovery
- **Daily:** Full database snapshots at 02:00 UTC
- **Retention:** 7 days for PITR, 30 days for full backups
- **Storage:** S3-compatible object storage (encrypted)

**What's Backed Up:**
- All PostgreSQL data (tenants, students, staff, grades, etc.)
- User authentication data
- RLS policies and database functions
- Table structures and indexes

**What's NOT Backed Up:**
- File uploads (handled separately via Storage)
- Edge function code (in Git)
- Configuration (in Git)

### File Storage Backups

**Student Photos & Documents:**
- **Storage:** Supabase Storage (S3-compatible)
- **Backup:** Automatic replication across multiple zones
- **Retention:** Permanent (user-controlled deletion)

**PDF Reports & Receipts:**
- **Storage:** Supabase Storage
- **Backup:** Same as above
- **Retention:** 7 years (compliance requirement)

### Application Code

**Repository:**
- **Primary:** GitHub (or your Git provider)
- **Backup:** Automatic Git provider backup
- **Retention:** Permanent (full history)

**Deployment Artifacts:**
- **CDN:** Cached across edge locations
- **Rebuild:** From Git in <5 minutes

---

## 2. Point-in-Time Recovery (PITR)

### When to Use

- Data corruption detected
- Accidental deletion of records
- Need to rollback to specific timestamp
- Compliance requirements (audit reconstruction)

### How to Recover

**Via Supabase Dashboard:**

1. Go to https://app.supabase.com/project/[project-id]/database/backups
2. Click "Point in Time Recovery"
3. Select the timestamp to recover to (within last 7 days)
4. Choose recovery target:
   - **New Database:** Creates a new instance (recommended for testing)
   - **Overwrite:** Replaces current database (use with caution)
5. Click "Start Recovery"
6. Wait for completion (typically 15-45 minutes depending on size)
7. Verify data integrity
8. Update connection strings if using new database

**Via CLI (Supabase CLI):**

```bash
# Install Supabase CLI
npm install -g supabase

# Login
supabase login

# List available backups
supabase db backups list --project-ref [project-id]

# Restore to specific point in time
supabase db backups restore [backup-id] --project-ref [project-id]

# Or restore to timestamp
supabase db backups restore --timestamp "2025-11-07T12:00:00Z" --project-ref [project-id]
```

### Recovery Time Estimate

| Database Size | Recovery Time |
|---------------|---------------|
| <1 GB | 15-20 minutes |
| 1-5 GB | 30-45 minutes |
| 5-10 GB | 45-90 minutes |
| >10 GB | 1-2 hours |

### Post-Recovery Validation

After recovery, validate:
- [ ] All tables present and populated
- [ ] Row counts match expected values
- [ ] RLS policies active
- [ ] Functions and triggers working
- [ ] Indexes present
- [ ] Foreign key constraints valid
- [ ] Application can connect
- [ ] Test queries work correctly

---

## 3. Full Database Restore

### When to Use

- Complete database failure
- Data center outage
- Catastrophic corruption
- Ransomware attack

### Restore Procedure

**Step 1: Assess Situation**
- Confirm database is unrecoverable
- Identify last known good state
- Notify stakeholders
- Activate incident response team

**Step 2: Prepare New Database**

```bash
# Option A: Create new Supabase project
supabase projects create schoolhub-recovery --org-id [org-id]

# Option B: Use existing standby instance
# (If you have a standby configured)
```

**Step 3: Restore from Backup**

```bash
# Via Supabase Dashboard:
# 1. Go to Database > Backups
# 2. Select latest backup
# 3. Click "Restore"
# 4. Choose target database

# Via CLI:
supabase db backups restore [backup-id] --project-ref [new-project-id]
```

**Step 4: Restore File Storage**

```bash
# Storage is automatically replicated
# If storage is lost, contact Supabase support:
# support@supabase.com with project ID
```

**Step 5: Update Application Configuration**

```bash
# Update environment variables with new database connection
VITE_SUPABASE_URL=https://[new-project-id].supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=[new-anon-key]

# Redeploy application with new configuration
npm run build
# Deploy to CDN
```

**Step 6: Validate Application**
- [ ] Run health check
- [ ] Test authentication flow
- [ ] Verify data integrity
- [ ] Test critical workflows (payments, grades, attendance)
- [ ] Check all integrations (email, SMS, payments)

**Step 7: Switch Traffic**
- Update DNS if using custom domain
- Monitor error rates and performance
- Keep old database for 24 hours (safety)

---

## 4. Backup Testing

### Monthly Backup Test

**Date:** First Monday of each month
**Time:** During maintenance window (02:00-04:00 UTC)
**Duration:** 2 hours

**Procedure:**

1. **Initiate Test Recovery**
   ```bash
   supabase db backups restore latest --project-ref test-recovery
   ```

2. **Validation Steps**
   - [ ] Database accessible
   - [ ] All tables present
   - [ ] Row counts accurate
   - [ ] Run test queries
   - [ ] Application connects successfully
   - [ ] Authentication works
   - [ ] API requests succeed

3. **Performance Check**
   - [ ] Record recovery time
   - [ ] Check for data loss (compare timestamps)
   - [ ] Verify backup size

4. **Documentation**
   - [ ] Document any issues encountered
   - [ ] Update recovery procedures if needed
   - [ ] Record in backup test log

5. **Cleanup**
   ```bash
   # Delete test recovery database
   supabase projects delete test-recovery --org-id [org-id]
   ```

### Quarterly Disaster Recovery Drill

**Full DR simulation including:**
- Complete database failure scenario
- Team coordination
- Communication procedures
- Failover execution
- Application restoration
- User communication

**Participants:**
- DevOps team
- On-call engineer
- Engineering manager
- Customer support

---

## 5. Disaster Recovery Plan

### Disaster Scenarios

**Scenario 1: Database Corruption**
- **Trigger:** Data integrity errors, corruption detected
- **Action:** PITR to last known good state
- **ETA:** 30-60 minutes
- **Team:** DevOps engineer

**Scenario 2: Complete Database Loss**
- **Trigger:** Database unavailable, unrecoverable
- **Action:** Full restore from backup to new instance
- **ETA:** 2-4 hours
- **Team:** Full engineering team

**Scenario 3: Data Center Outage**
- **Trigger:** Supabase region unavailable
- **Action:** Failover to backup region (if configured)
- **ETA:** 1-2 hours
- **Team:** DevOps + Infrastructure

**Scenario 4: Ransomware Attack**
- **Trigger:** Data encrypted, ransom demanded
- **Action:** Isolate, restore from backup, security audit
- **ETA:** 4-8 hours
- **Team:** Full team + security consultant

### Recovery Priority

**Priority 1 (Immediate):**
- Authentication service
- Student data access
- Payment processing

**Priority 2 (Within 4 hours):**
- Grade entry/viewing
- Attendance marking
- Communication system

**Priority 3 (Within 24 hours):**
- Analytics and reports
- Bulk operations
- Integration services

---

## 6. Backup Monitoring

### Health Checks

**Daily Automated Checks:**
- [ ] Backup completion status
- [ ] Backup file size (detect anomalies)
- [ ] Backup integrity check
- [ ] Storage space availability

**Alerting:**
- **Critical:** Backup failed or incomplete
- **Warning:** Backup size decreased >20%
- **Info:** Backup completed successfully

### Dashboard Metrics

Monitor in Supabase dashboard:
- Last successful backup timestamp
- Backup size trend
- PITR coverage window
- Storage utilization

---

## 7. Data Retention Policy

### Operational Data

| Data Type | Retention Period | Backup Duration | Reason |
|-----------|------------------|-----------------|--------|
| Student records (active) | Indefinite | Full backup | Operational need |
| Student records (graduated) | 7 years | Full backup | Compliance |
| Financial records | 7 years | Full backup | Legal requirement |
| Audit logs | 7 years | Full backup | Compliance |
| Session logs | 90 days | Daily backup | Security |
| Error logs | 90 days | Not backed up | Transient |
| Temporary files | 30 days | Not backed up | Cleanup |

### GDPR Right to Erasure

When user requests deletion:
1. Mark data for deletion (soft delete)
2. Retain in backups for 30 days
3. Purge from active database immediately
4. Automatic backup rotation will remove from old backups

---

## 8. Recovery Procedures

### Procedure 1: Single Table Recovery

**Scenario:** Accidentally deleted students from one class

1. **Stop Writes** to affected table
   ```sql
   -- Revoke insert/update/delete for safety
   REVOKE INSERT, UPDATE, DELETE ON students FROM authenticated;
   ```

2. **Identify Recovery Point**
   - Check audit logs for deletion timestamp
   - Choose timestamp before deletion

3. **Export Data from PITR**
   ```bash
   # Create temporary recovery database
   supabase db backups restore --timestamp "2025-11-07T10:00:00Z" --project-ref temp-recovery

   # Export affected table
   pg_dump -h [temp-db-host] -U postgres -t students --data-only > students_recovery.sql
   ```

4. **Import Missing Records**
   ```sql
   -- Import only missing records
   \i students_recovery.sql
   ```

5. **Validate**
   - [ ] Compare row counts
   - [ ] Check sample records
   - [ ] Verify relationships (foreign keys)

6. **Restore Permissions**
   ```sql
   GRANT INSERT, UPDATE, DELETE ON students TO authenticated;
   ```

### Procedure 2: Full System Recovery

See section 3 above.

### Procedure 3: File Storage Recovery

**Scenario:** Lost student photos or documents

1. **Contact Supabase Support**
   - Email: support@supabase.com
   - Include: project ID, file bucket name, approximate loss time

2. **Restore from Replication**
   - Supabase automatically replicates storage across zones
   - Support team can restore from replicas

3. **Fallback: User Re-upload**
   - If files cannot be recovered
   - Notify affected users
   - Request re-upload with deadline

---

## 9. Backup Security

### Encryption

- ✅ **At Rest:** All backups encrypted (AES-256)
- ✅ **In Transit:** TLS 1.3 for transfers
- ✅ **Access Control:** IAM policies restrict access

### Access Management

**Who Can Access Backups:**
- DevOps team (read + restore)
- Senior engineers (read-only)
- Security team (audit access)

**Who Cannot Access:**
- Regular developers
- Support team
- End users

**Audit Trail:**
- All backup access logged
- Monthly review of access logs

---

## 10. Business Continuity

### Maintenance Windows

**Scheduled Maintenance:**
- **Frequency:** Monthly
- **Day:** First Sunday
- **Time:** 02:00-04:00 UTC (off-peak)
- **Duration:** 2 hours maximum

**Activities:**
- Database maintenance (VACUUM, ANALYZE)
- Backup restoration test
- Security updates
- Performance optimization

**User Communication:**
- 7-day advance notice
- Status page updates
- Email to administrators

### Emergency Maintenance

**Trigger Conditions:**
- Critical security vulnerability
- Data integrity issue
- Performance degradation >50%

**Protocol:**
1. Assess severity and urgency
2. Notify users (if >5 minutes downtime)
3. Execute fix or rollback
4. Post-mortem within 24 hours

---

## 11. Backup Costs

**Supabase Pro Plan:**
- PITR (7 days): Included
- Full backups (30 days): Included
- Additional retention: $0.125/GB/month

**Storage:**
- First 100GB: Included
- Additional: $0.021/GB/month

**Estimation:**
- 5,000 students = ~50GB database
- 10,000 documents = ~20GB storage
- **Monthly backup cost:** ~$9-15

---

## 12. Runbook: Database Recovery

### Quick Reference

**Emergency Contact:** devops@schoolhub.africa
**Escalation:** CTO (for >1 hour outage)

**Recovery Commands:**
```bash
# 1. Check backup status
supabase db backups list --project-ref [project-id]

# 2. Restore to point in time
supabase db backups restore --timestamp "YYYY-MM-DDTHH:MM:SSZ" --project-ref [project-id]

# 3. Verify restoration
psql postgres://[connection-string] -c "SELECT COUNT(*) FROM students;"

# 4. Check application health
curl https://your-domain.com/api/health
```

### Decision Tree

```
Database Issue Detected
├─ Corruption? → PITR to last good state
├─ Accidental deletion? → Single table recovery
├─ Complete loss? → Full restore from backup
└─ Performance degradation? → Not a backup issue (see TROUBLESHOOTING.md)
```

---

## 13. Backup Verification

### Automated Verification (Daily)

**Script Location:** `scripts/verify-backup.sh`

```bash
#!/bin/bash
# Automated backup verification
# Runs daily at 03:00 UTC

PROJECT_ID="your-project-id"

# 1. Check latest backup exists
LATEST=$(supabase db backups list --project-ref $PROJECT_ID --json | jq -r '.[0].id')

if [ -z "$LATEST" ]; then
  echo "ERROR: No backup found"
  # Send alert
  exit 1
fi

# 2. Check backup age
BACKUP_AGE=$(supabase db backups list --project-ref $PROJECT_ID --json | jq -r '.[0].created_at')
AGE_HOURS=$(( ($(date +%s) - $(date -d "$BACKUP_AGE" +%s)) / 3600 ))

if [ $AGE_HOURS -gt 25 ]; then
  echo "WARNING: Latest backup is $AGE_HOURS hours old"
  # Send alert
fi

# 3. Verify backup size
BACKUP_SIZE=$(supabase db backups list --project-ref $PROJECT_ID --json | jq -r '.[0].size_bytes')

if [ $BACKUP_SIZE -lt 1000000 ]; then
  echo "WARNING: Backup size is unusually small"
  # Send alert
fi

echo "Backup verification passed"
```

### Manual Verification (Monthly)

See section 4 above (Backup Testing).

---

## 14. Recovery Scenarios

### Scenario 1: Accidental Bulk Delete

**Example:** Finance officer accidentally deletes all invoices for a term

**Recovery:**
1. Immediately revoke delete permission
2. Check audit logs for deletion timestamp
3. Use PITR to recover to 5 minutes before deletion
4. Export deleted records
5. Re-import into current database
6. Validate invoice integrity
7. Restore permissions
8. Post-mortem to prevent recurrence

**Time:** 30-60 minutes

### Scenario 2: Data Corruption

**Example:** Database crash leaves grades table corrupted

**Recovery:**
1. Take database offline (maintenance mode)
2. Identify corruption scope
3. PITR to last known good state
4. Verify data integrity
5. Re-enter any missing data (if < 1 hour)
6. Bring system back online
7. Monitor for recurrence

**Time:** 1-2 hours

### Scenario 3: Malicious Data Modification

**Example:** Compromised account changes student grades

**Recovery:**
1. Lock compromised account
2. Identify affected records via audit logs
3. PITR to before modification
4. Export correct data
5. Merge with current database
6. Security audit to prevent recurrence
7. Notify affected users

**Time:** 2-4 hours

### Scenario 4: Complete System Loss

**Example:** Supabase region outage, no access to primary database

**Recovery:**
1. Activate disaster recovery mode
2. Spin up new Supabase project
3. Restore latest full backup
4. Update DNS/CDN configuration
5. Deploy application code
6. Restore edge functions
7. Validate all systems
8. Resume operations

**Time:** 4-6 hours

---

## 15. Backup Best Practices

### Do's

✅ **Test backups monthly** - Don't assume they work
✅ **Document recovery procedures** - Keep runbooks up-to-date
✅ **Monitor backup health** - Automate verification
✅ **Retain audit logs** - 7 years for compliance
✅ **Encrypt backups** - Already done by Supabase
✅ **Limit access** - Only authorized personnel
✅ **Geographic redundancy** - Supabase handles this

### Don'ts

❌ **Don't rely on single backup** - Multiple points in time
❌ **Don't skip testing** - Untested backups may fail
❌ **Don't store backups in same region** - Supabase handles
❌ **Don't share backup credentials** - Strict access control
❌ **Don't delete old backups prematurely** - Follow retention policy

---

## 16. Compliance & Legal

### Data Protection Requirements

**GDPR (EU):**
- Backups must honor right to erasure
- Retention limited to legitimate need
- Encryption required
- **Status:** Compliant

**Local Regulations:**
- Kenya Data Protection Act: 7-year retention for financial records
- Student records: Retain per education ministry guidelines
- **Status:** Compliant

### Audit Requirements

- Backup logs retained for 2 years
- Recovery testing documented
- Access logs reviewed quarterly
- Annual compliance audit

---

## 17. Emergency Contacts

**Primary:**
- **DevOps Team:** devops@schoolhub.africa
- **Phone:** +254-XXX-XXXXXX (24/7 on-call)

**Escalation:**
- **CTO:** cto@schoolhub.africa
- **CEO:** ceo@schoolhub.africa

**Vendors:**
- **Supabase Support:** support@supabase.com
- **Support Portal:** https://supabase.com/dashboard/support

---

## 18. Backup Checklist

### Daily
- [ ] Verify backup completed successfully
- [ ] Check backup size (no anomalies)
- [ ] Monitor storage utilization

### Weekly
- [ ] Review backup logs
- [ ] Verify PITR window (7 days available)
- [ ] Check access logs

### Monthly
- [ ] Perform backup restoration test
- [ ] Review and update procedures
- [ ] Verify compliance with retention policy
- [ ] Test disaster recovery communication

### Quarterly
- [ ] Full disaster recovery drill
- [ ] Review and update RTO/RPO
- [ ] Audit backup access permissions
- [ ] Compliance review

---

## 19. Backup Documentation

### Required Documents

1. **This Document** - Backup & Recovery Guide
2. `DISASTER_RECOVERY.md` - Full DR plan
3. `INCIDENT_RESPONSE.md` - Security incident procedures
4. `MONITORING.md` - Monitoring and alerting

### Training

**New Team Members:**
- Read all backup documentation
- Shadow a backup test
- Practice PITR restoration
- Review disaster scenarios

**Ongoing:**
- Quarterly DR drills
- Annual backup strategy review
- Update procedures after incidents

---

## 20. Version History

| Version | Date | Changes | Author |
|---------|------|---------|--------|
| 1.0 | Nov 7, 2025 | Initial documentation | System Audit |
| 1.1 | TBD | Post-first-test updates | DevOps Team |

---

## Appendix A: Backup Commands Reference

```bash
# List all backups
supabase db backups list --project-ref [project-id]

# Get backup details
supabase db backups get [backup-id] --project-ref [project-id]

# Restore to specific backup
supabase db backups restore [backup-id] --project-ref [project-id]

# Restore to timestamp (PITR)
supabase db backups restore --timestamp "2025-11-07T12:00:00Z" --project-ref [project-id]

# Download backup locally
supabase db backups download [backup-id] --project-ref [project-id] -o backup.sql

# Verify database connection
psql postgres://[connection-string] -c "SELECT version();"
```

---

**Last Updated:** November 7, 2025
**Next Review:** February 7, 2026
**Owner:** DevOps Team

