# Data Retention Policy

**Effective Date**: 2025-10-23  
**Last Updated**: 2025-10-23  
**Version**: 1.0

## Purpose

This policy defines how long SchoolHub Africa retains personal and educational data, ensuring compliance with GDPR (EU), FERPA (US), and local education laws while supporting legitimate business and legal needs.

## Scope

Applies to all data stored in SchoolHub Africa, including:
- Student academic records
- Staff employment records
- Financial records
- Communications (emails, SMS, messages)
- Audit logs
- Backups

## Retention Schedule

### 1. Student Data

| Data Type | Retention Period | Justification | Disposal Method |
|-----------|------------------|---------------|-----------------|
| **Academic Records** (grades, transcripts) | **Permanent (active)** / 5 years post-graduation | Transcript requests, transfer records | Archival to cold storage, then secure deletion |
| **Attendance Records** | 3 years from end of academic year | Compliance, statistical analysis | Anonymize, then delete |
| **Disciplinary Records** | 5 years from incident date | Legal defense, pattern tracking | Secure deletion, preserve anonymized stats |
| **Admission Files** | Duration of enrollment + 2 years | Re-enrollment, audits | Secure deletion |
| **Student Photos/Videos** | Until consent withdrawn or graduation + 1 year | Yearbook, school communications | Delete from all systems including backups |
| **Medical Information** | Duration of enrollment + 3 years | Health emergencies, legal requirement | Secure deletion (encrypted disposal) |
| **Contact Information** (name, email, phone) | 5 years post-graduation | Alumni communications, transcripts | Anonymize or delete |
| **Fee Records** | 7 years from payment date | Tax compliance, audits | Archive to cold storage |

**Special Case: Alumni**:
- Graduated students: Records archived (read-only) for 5 years
- After 5 years: Delete or obtain explicit consent for alumni services
- Transcripts: Kept permanent (legal requirement for education institutions)

### 2. Staff Data

| Data Type | Retention Period | Justification | Disposal Method |
|-----------|------------------|---------------|-----------------|
| **Employment Records** (contracts, performance) | 7 years post-employment | Tax, legal, reference checks | Secure deletion |
| **Payroll Records** | 7 years from payment date | Tax compliance (IRS, HMRC, etc.) | Archive to cold storage |
| **Training Records** | Duration of employment + 3 years | Compliance certification | Delete |
| **Disciplinary Records** | 7 years from incident | Legal defense | Secure deletion |
| **Background Checks** | 3 years or duration of employment | Compliance, audits | Shred/delete securely |
| **Contact Information** | 2 years post-employment | Reference checks, rehire | Anonymize or delete |

### 3. Guardian/Parent Data

| Data Type | Retention Period | Justification | Disposal Method |
|-----------|------------------|---------------|-----------------|
| **Contact Information** | While child enrolled + 1 year | School communications | Delete |
| **Consent Records** | Duration + 3 years | Proof of consent (GDPR) | Archive, then delete |
| **Payment Records** | 7 years from payment | Financial audits | Archive to cold storage |
| **Communications** (emails, SMS) | 3 years from date sent | Legal defense, audits | Delete |

### 4. Financial Data

| Data Type | Retention Period | Justification | Disposal Method |
|-----------|------------------|---------------|-----------------|
| **Invoices** | 7 years from invoice date | Tax compliance, audits | Archive to cold storage |
| **Payment Records** (receipts, transactions) | 7 years from payment date | Financial audits, dispute resolution | Archive to cold storage |
| **Bank Statements** | 7 years | Financial audits | Secure deletion |
| **Expense Reports** | 7 years | Tax deductions, audits | Archive to cold storage |
| **Tax Documents** | 7 years + current year | Legal requirement | Archive, then secure deletion |

### 5. System Data

| Data Type | Retention Period | Justification | Disposal Method |
|-----------|------------------|---------------|-----------------|
| **Audit Logs** | 7 years | GDPR accountability, security investigations | Archive to cold storage |
| **Access Logs** (authentication) | 1 year | Security monitoring, compliance | Rolling deletion |
| **Security Incident Logs** | 7 years | Legal defense, pattern analysis | Archive to cold storage |
| **Backup Data** | 90 days (rolling) | Disaster recovery | Overwrite with new backups |
| **Anonymized Analytics** | Indefinite | Product improvement, research | N/A (no PII) |
| **Session Data** | 30 days | Troubleshooting, fraud detection | Rolling deletion |

### 6. Communications

| Data Type | Retention Period | Justification | Disposal Method |
|-----------|------------------|---------------|-----------------|
| **In-App Messages** | 3 years from date sent | Legal defense, audits | Delete |
| **Email Communications** | 3 years from date sent | Record keeping, disputes | Delete |
| **SMS Notifications** | 1 year from date sent | Delivery confirmation | Delete |
| **WhatsApp Messages** | 1 year from date sent | Delivery confirmation | Delete (if logged) |
| **System Notifications** | 90 days | User convenience | Rolling deletion |

## Retention Trigger Events

| Event | Action | Timeline |
|-------|--------|----------|
| Student graduates | Start 5-year retention clock | At graduation date |
| Student withdraws | Start 2-year retention clock | At withdrawal date |
| Staff terminates | Start 7-year retention clock | At termination date |
| Payment completed | Start 7-year retention clock | At payment date |
| Consent withdrawn | Immediate deletion (except legal holds) | Within 30 days |
| Account deleted | Immediate deletion (except legal holds) | Within 30 days |
| Legal hold issued | Suspend all deletions for affected data | Immediately |

## Automated Deletion

**Edge Function**: `cleanup-expired-data`  
**Schedule**: Daily at 02:00 UTC  
**Actions**:
1. Query `audit_logs` for records older than retention period
2. Query `user_invitations_v2` for expired invitations (> 90 days past expiry)
3. Query `students` joined with `profiles` for graduated students (graduation_date + 5 years < today)
4. Anonymize or delete per disposal method
5. Log all deletions in `audit_logs` (action: `DATA_DELETED_RETENTION`)

**Manual Override**: DPO or IT admin can pause automated deletion if:
- Ongoing legal dispute involving data
- Regulatory investigation
- Backup restoration in progress

## Disposal Methods

### Secure Deletion

**Definition**: Data is permanently deleted and cannot be recovered.

**Method**:
```sql
-- Hard delete (not soft delete)
DELETE FROM students WHERE id = 'student-id';
DELETE FROM profiles WHERE id = 'profile-id';

-- Vacuum to reclaim space
VACUUM FULL students;
```

**For Files** (photos, documents):
```typescript
// Delete from storage bucket
await supabase.storage
  .from('bucket')
  .remove(['path/to/file']);

// Overwrite with random data (if storing locally)
dd if=/dev/urandom of=file bs=1M count=size
rm -f file
```

### Anonymization

**Definition**: Remove or pseudonymize PII while retaining data structure for statistics.

**Method**:
```sql
-- Anonymize student for statistics (keep grades, remove identity)
UPDATE students
SET 
  profile_id = NULL,
  admission_number = 'ANONYMIZED_' || id,
  guardian_name = NULL,
  guardian_email = NULL,
  guardian_phone = NULL,
  medical_info = NULL,
  anonymized = true,
  anonymized_at = NOW()
WHERE id = 'student-id';

UPDATE profiles
SET
  full_name = 'Anonymized Student',
  email = NULL,
  phone = NULL,
  date_of_birth = NULL,
  avatar_url = NULL
WHERE id = 'profile-id';

-- Grades remain for class mean calculations
-- Attendance remains for statistics
```

### Archival

**Definition**: Move to cold storage (infrequently accessed, lower cost).

**Method**:
```typescript
// Export to JSON
const data = await supabase
  .from('students')
  .select('*')
  .eq('graduation_year', 2020);

// Upload to S3 Glacier or equivalent
await s3.putObject({
  Bucket: 'schoolhub-archives',
  Key: `students/2020/export-${Date.now()}.json`,
  Body: JSON.stringify(data),
  StorageClass: 'GLACIER'
});

// Delete from primary database
await supabase.from('students').delete()...
```

## Legal Holds

**Definition**: Suspension of deletion due to litigation, investigation, or audit.

**Process**:
1. Legal or compliance team identifies data subject to hold
2. IT admin creates legal hold record:
   ```sql
   INSERT INTO legal_holds (
     entity_type, entity_id, reason, issued_by, issued_at
   ) VALUES (
     'student', 'student-id', 'Pending litigation', 'legal@school', NOW()
   );
   ```
3. Automated deletion skips any records with active legal holds
4. When hold lifted, deletion resumes per normal schedule

**Duration**: Until legal matter resolved (documented in `legal_holds` table).

## Exceptions

**Legitimate Reasons to Deviate**:
1. **Legal Requirement**: Law requires longer retention (e.g., tax records in some countries: 10 years)
2. **Ongoing Litigation**: Legal hold issued
3. **Consent for Longer Retention**: User explicitly consents to extended retention (e.g., alumni network)
4. **Anonymized Data**: No PII, can retain indefinitely for research

**Approval**: DPO or Legal must approve all exceptions (documented in writing).

## Data Subject Rights

**Right to Erasure ("Right to be Forgotten")**:
- User can request deletion before retention period expires
- Exceptions: Legal obligation to retain (e.g., financial records for tax)
- Response: Within 30 days per GDPR

**Process**:
```typescript
// Edge function: gdpr-delete-data
// Checks for legal holds, then deletes or anonymizes
```

## Responsibilities

| Role | Responsibility |
|------|----------------|
| **Data Protection Officer (DPO)** | Oversee policy compliance, approve exceptions |
| **IT Administrator** | Configure automated deletion, execute manual deletions |
| **School Administrator** | Notify IT of graduation dates, withdrawals |
| **Legal Team** | Issue legal holds, advise on retention requirements |
| **Audit Team** | Verify retention policy compliance |

## Audits

**Frequency**: Annual  
**Scope**:
- Review sample of deleted records (via audit logs)
- Verify automated deletion running correctly
- Check for orphaned data (records past retention period)
- Test data export and deletion workflows

**Report**: Submitted to DPO and school board.

## Policy Review

**Frequency**: Annually or when:
- Laws change (e.g., new data retention law)
- Business needs change (e.g., new service requiring longer retention)
- Audit finds non-compliance

**Approval**: DPO + Legal Team + School Board

## Related Policies

- `docs/compliance/GDPR_COMPLIANCE.md` - GDPR requirements
- `docs/compliance/FERPA_COMPLIANCE.md` - FERPA requirements
- `docs/PRIVACY_POLICY.md` - User-facing privacy notice
- `docs/compliance/PROCESSING_REGISTER.md` - Data processing inventory

## Contact

**Questions**: dpo@schoolhub.africa or legal@schoolhub.africa

---

**Approved By**: [School Board / DPO]  
**Date**: 2025-10-23  
**Next Review**: 2026-10-23
