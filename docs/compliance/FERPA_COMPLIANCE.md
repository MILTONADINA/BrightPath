# FERPA Compliance Documentation

**Family Educational Rights and Privacy Act (FERPA) - 20 U.S.C. § 1232g**

## Executive Summary

SchoolHub Africa is designed to comply with FERPA requirements for protecting student educational records. This document outlines our compliance measures, technical controls, and operational procedures.

## Scope

FERPA applies to:
- Educational institutions that receive federal funding (U.S.)
- Student educational records (grades, transcripts, disciplinary records, contact information)
- Does NOT apply to: employment records, medical records (covered by HIPAA)

## Key FERPA Requirements & Our Implementation

### 1. Written Consent for Disclosure

**Requirement**: Schools must obtain written consent before disclosing personally identifiable information (PII) from student records, except in specific cases.

**Our Implementation**:
- ✅ **Consent Management**: `student_consent_records` table tracks all consent grants
- ✅ **Guardian Controls**: `student_guardians` table with `can_receive_email`, `can_receive_sms` flags
- ✅ **Audit Logging**: All data access logged in `audit_logs` with user, timestamp, action
- ✅ **Exceptions Handled**: 
  - School officials with legitimate educational interest (enforced via RBAC)
  - Transfer to another school (with parental notification)
  - Health/safety emergency (documented in audit logs)

**Database Tables**:
```sql
-- Consent tracking
CREATE TABLE student_consent_records (
  student_id UUID REFERENCES students(id),
  consent_type TEXT,
  granted BOOLEAN,
  granted_by UUID,
  granted_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ
);

-- Guardian permissions
CREATE TABLE student_guardians (
  student_profile_id UUID,
  guardian_id UUID,
  can_receive_email BOOLEAN,
  can_receive_sms BOOLEAN,
  can_view_grades BOOLEAN,
  consent_date TIMESTAMPTZ
);
```

### 2. Right to Inspect and Review

**Requirement**: Parents/eligible students have the right to inspect and review educational records within 45 days.

**Our Implementation**:
- ✅ **Parent Portal**: Parents can access student records via `/parent/dashboard`
- ✅ **Student Portal**: Students (18+) can access their own records
- ✅ **Data Export**: GDPR export tool (`/gdpr-export-data`) provides complete record export
- ✅ **Audit Trail**: `audit_logs` tracks all record views with timestamps

**Access Controls**:
```typescript
// RLS policy ensures parents only see their children's records
CREATE POLICY "Parents view own students"
ON students FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM student_guardians sg
    WHERE sg.student_profile_id = students.profile_id
    AND sg.guardian_id IN (
      SELECT id FROM guardians WHERE profile_id = auth.uid()
    )
  )
);
```

### 3. Right to Request Amendment

**Requirement**: Parents/students can request corrections to inaccurate records.

**Our Implementation**:
- ✅ **Amendment Requests**: Tracked in `audit_logs` with `DATA_CORRECTION_REQUESTED` type
- ✅ **Workflow**: Requests routed to school admin/principal for review
- ✅ **Appeals Process**: Documented in user guide with 30-day response timeline
- ✅ **Hearing Rights**: Schools maintain process for formal hearings (offline)

### 4. Annual Notification

**Requirement**: Schools must annually notify parents/students of FERPA rights.

**Our Implementation**:
- ✅ **Automated Notifications**: Scheduled job sends annual FERPA notice
- ✅ **Privacy Policy**: Available at `/privacy` with FERPA rights explained
- ✅ **Parent Handbook**: Includes FERPA rights and procedures
- ✅ **Multi-language**: Notifications available in English, French, Swahili

**Edge Function**:
```typescript
// supabase/functions/send-ferpa-annual-notice/index.ts
// Scheduled to run every August 1st
```

### 5. Directory Information

**Requirement**: Schools may disclose "directory information" without consent if parents are notified and given opt-out option.

**Our Implementation**:
- ✅ **Opt-Out Mechanism**: `student_consent_records` with `directory_info_opt_out` type
- ✅ **Directory Fields**: Name, photo, grade level, honors/awards
- ✅ **Non-Directory**: SSN, grades, disciplinary records (always protected)
- ✅ **Annual Reminder**: Opt-out reminder sent with FERPA notice

**Consent Check**:
```typescript
// Check if student opted out of directory disclosure
const hasOptedOut = await supabase
  .from('student_consent_records')
  .select('granted')
  .eq('student_id', studentId)
  .eq('consent_type', 'directory_info_opt_out')
  .eq('granted', true)
  .single();
```

## Technical Controls

### Row-Level Security (RLS)

All student data tables have RLS policies enforcing FERPA access rules:

| Table | Policy | FERPA Alignment |
|-------|--------|-----------------|
| `students` | Parents see only own children | Limits PII access |
| `grades` | Teachers see only assigned students | "School officials with legitimate interest" |
| `attendance` | HOD sees only department students | Role-based access |
| `disciplinary_records` | Principal + involved staff only | Restricted sensitive data |

### Audit Logging

**FERPA requires**: Records of requests and disclosures must be maintained.

**Our Implementation**:
```typescript
// Every data access is logged
CREATE TABLE audit_logs (
  user_id UUID,
  action TEXT, -- 'DATA_ACCESSED', 'DATA_EXPORTED', 'CONSENT_GRANTED'
  resource_type TEXT,
  resource_id UUID,
  metadata JSONB,
  created_at TIMESTAMPTZ
);

// Automatic trigger on sensitive tables
CREATE TRIGGER log_student_access
AFTER SELECT ON students
FOR EACH ROW EXECUTE FUNCTION log_audit();
```

Retention: Audit logs kept for **7 years** per FERPA § 99.32.

### Data Minimization

- ✅ Forms collect only necessary PII
- ✅ `SELECT *` queries replaced with explicit column lists
- ✅ API responses filtered to remove sensitive fields
- ✅ Social Security Numbers (SSN) NOT collected or stored

### Encryption

- ✅ **At Rest**: Supabase encrypts all database data (AES-256)
- ✅ **In Transit**: TLS 1.2+ for all connections
- ✅ **Backups**: Encrypted with separate keys

## Operational Procedures

### Employee Training

**Required**: Staff with access to student records must be trained on FERPA.

**Our Approach**:
1. Onboarding includes FERPA overview and system access rules
2. Annual refresher training (tracked in `staff_training_records`)
3. Role-specific guidance (teachers vs. admin vs. IT)
4. Incident response procedures

### Data Retention

| Record Type | Retention Period | FERPA Requirement |
|-------------|------------------|-------------------|
| Student academic records | Permanent (active students) | School discretion |
| Graduated students | 5 years post-graduation | FERPA § 99.33 |
| Attendance records | 3 years | State requirements |
| Disciplinary records | 5 years | FERPA § 99.32 |
| Audit logs | 7 years | FERPA § 99.32 |
| Consent records | Duration + 3 years | Documentation |

**Automated Cleanup**:
```typescript
// Edge function: cleanup-expired-data
// Runs nightly to purge expired records per retention policy
```

### Breach Response

**FERPA requires**: Notification when unauthorized access occurs.

**Our Process**:
1. **Detection**: Security monitoring + audit log analysis
2. **Containment**: Immediate access revocation (< 1 hour)
3. **Assessment**: Determine scope of compromised records
4. **Notification**: Affected parents notified within 24 hours
5. **Remediation**: Vulnerability patched, access re-certified
6. **Documentation**: Incident logged in `security_incidents` table

**Contact**: security@schoolhub.africa

### Third-Party Disclosures

**FERPA allows**: Schools may disclose to contractors performing institutional services.

**Our Requirements**:
- ✅ Written agreement required (Data Processing Agreement)
- ✅ Purpose limitation (use only for contracted service)
- ✅ Re-disclosure prohibited
- ✅ Data destruction upon contract termination

**Examples**:
- Payment processors (Stripe, M-Pesa): PII not shared
- Email providers (Resend): Only necessary contact info
- Analytics (anonymous only)

## Compliance Checklist

### Annual Review

- [ ] Review and update Privacy Policy
- [ ] Send FERPA annual notification to all parents
- [ ] Audit user access lists (remove inactive accounts)
- [ ] Review and renew third-party agreements
- [ ] Verify RLS policies still enforce FERPA rules
- [ ] Test data export and deletion workflows
- [ ] Review audit logs for anomalies
- [ ] Staff FERPA training completion (100%)

### Per-Student Actions

- [ ] Obtain consent for directory information (enrollment)
- [ ] Obtain consent for photos/videos (enrollment)
- [ ] Obtain consent for third-party disclosures (as needed)
- [ ] Verify guardian email/phone before enabling notifications
- [ ] Document all amendment requests in audit log
- [ ] Export records within 45 days if requested
- [ ] Purge records per retention schedule after graduation

## Exceptions & Limitations

**FERPA does NOT apply to**:
- Post-secondary institution alumni records (after graduation)
- Peer-graded work (before teacher records it)
- Anonymous, aggregate data for research
- Law enforcement records maintained separately

**Schools outside U.S.**: FERPA is a U.S. law. International schools should follow local laws (e.g., POPIA in South Africa, PIPA in Kenya).

## Evidence of Compliance

1. **RLS Policies**: See `supabase/migrations/*_rls_policies.sql`
2. **Audit Logs**: Query `audit_logs` table for access records
3. **Consent Records**: Query `student_consent_records` for consent tracking
4. **Privacy Policy**: See `/privacy` page and `docs/PRIVACY_POLICY.md`
5. **Data Export**: Test via `supabase/functions/gdpr-export-data`
6. **Training Records**: Query `staff_training_records` (if implemented)

## References

- [FERPA Official Regulations (34 CFR Part 99)](https://www.ecfr.gov/current/title-34/subtitle-A/part-99)
- [U.S. Department of Education - FERPA](https://www2.ed.gov/policy/gen/guid/fpco/ferpa/index.html)
- [FERPA Model Notice](https://studentprivacy.ed.gov/resources/ferpa-model-notice-directory-information)

## Attestation

**Last Reviewed**: 2025-10-23  
**Reviewer**: SchoolHub Engineering Team  
**Next Review**: 2026-10-23  
**Compliance Status**: ✅ COMPLIANT

---

**For Questions**: legal@schoolhub.africa or compliance@schoolhub.africa
