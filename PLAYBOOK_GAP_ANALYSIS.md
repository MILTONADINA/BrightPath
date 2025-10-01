# SchoolHub Playbook vs Implementation - Gap Analysis

## Executive Summary

**Overall Completion: ~85%**

The current implementation covers most core features but has gaps in advanced workflows, role-specific features, and production hardening. This document identifies all gaps and provides implementation priorities.

---

## ✅ **FULLY IMPLEMENTED FEATURES**

### 1. Authentication & Authorization ✅
- [x] Multi-role system (Admin, Principal, Teacher, Student, Parent, Finance, Vendor)
- [x] Email verification
- [x] Protected routes with role-based access
- [x] Setup wizard for initial configuration
- [x] Password reset flow

### 2. Student Management ✅
- [x] Student CRUD operations
- [x] Bulk enrollment
- [x] Student profiles with photos
- [x] Student transcripts
- [x] Behavior tracking
- [x] Promotion system
- [x] Activity logs

### 3. Academic Management ✅
- [x] Academic years and terms
- [x] Programs and class sections
- [x] Course management
- [x] Teacher assignments
- [x] Timetable slots (manual)

### 4. Grade Management ✅
- [x] Assessment creation
- [x] Bulk grade entry
- [x] Grade analytics
- [x] Grade audit trail
- [x] Basic grade verification fields

### 5. Attendance System ✅
- [x] Session-based attendance
- [x] Attendance calendar
- [x] Attendance reports
- [x] Heatmap visualization

### 6. Fee Management ✅
- [x] Fee profiles
- [x] Invoice generation (single & bulk)
- [x] Payment recording
- [x] M-Pesa integration structure
- [x] Payment plans
- [x] Fee waivers
- [x] Payment history

### 7. Staff Management ✅
- [x] Staff directory
- [x] Department management
- [x] Teacher assignments
- [x] HOD assignment field

### 8. Communication ✅
- [x] Multi-channel structure (Email/SMS/WhatsApp)
- [x] Message templates
- [x] Bulk messaging
- [x] Recipients management

### 9. Analytics ✅
- [x] Academic analytics
- [x] Financial analytics
- [x] Attendance analytics
- [x] Grade distribution charts
- [x] Export capabilities

### 10. Parent Portal ✅
- [x] Student selector
- [x] Academic progress viewing
- [x] Attendance history
- [x] Fee status

---

## 🔶 **PARTIALLY IMPLEMENTED (Needs Enhancement)**

### 1. Grade Lifecycle Workflow ⚠️
**Status**: Database fields exist but enforcement missing

**Playbook Requirement**:
- Teacher enters → HOD Department Verified → Exam Officer Verified → Principal Release
- Cannot release if any department has missing assessments or unverified classes
- HOD sees coverage % of planned assessments

**Current State**:
- ✅ Fields: `hod_verified_by`, `exam_verified_by`, `released_by`
- ❌ No UI workflow enforcement
- ❌ No HOD coverage tracking
- ❌ No blocking validation before release

**Gap**: Need state machine, workflow UI, and validation checks

---

### 2. Parent Verification Gate ⚠️
**Status**: Partial implementation

**Playbook Requirement**:
- Parents must verify contact (email or phone OTP) before accessing Grades/Fees
- 403 error until verified
- OTP rate limiting

**Current State**:
- ✅ Tables: `otp_codes`, `parent_verifications`
- ✅ Component: `VerifyParentDialog`
- ❌ No guard/middleware enforcing verification
- ❌ OTP generation not fully wired
- ❌ No 403 blocking on parent portal tabs

**Gap**: Need backend guards and full OTP flow

---

### 3. HOD (Head of Department) Features ⚠️
**Status**: Role exists but limited features

**Playbook Requirement**:
- HOD dashboard: mean scores, coverage %, variance by class, outlier alerts
- HOD approves departmental grade finalization
- HOD tracks assessment coverage per subject
- Can see "class mean vs department mean"

**Current State**:
- ✅ HOD field in departments table
- ✅ HOD role in RBAC
- ❌ No HOD-specific dashboard
- ❌ No mean score caching/computation
- ❌ No coverage tracking
- ❌ No HOD approval workflow in grades

**Gap**: Need HOD dashboard, mean score calculations, and coverage tracker

---

### 4. Principal Transfer Workflow ⚠️
**Status**: Database structure exists, workflow incomplete

**Playbook Requirement**:
- Admin requests transfer (provides new principal email + reason)
- Vendor approves in dashboard
- On approval: demote old principal, promote new, send notifications
- All actions audited

**Current State**:
- ✅ Table: `principal_transfer_requests`
- ✅ Edge function: `handle-principal-transfer`
- ❌ No Admin request UI
- ❌ No Vendor approval dashboard
- ❌ Workflow not fully tested

**Gap**: Need Admin request form and Vendor dashboard

---

### 5. Dunning System ⚠️
**Status**: Structure exists, scheduling missing

**Playbook Requirement**:
- Automatic reminders at 7/14/30 days for overdue invoices
- Friendly tone, multi-channel (Email/SMS/WhatsApp)
- Stop conditions: paid/waived/opted-out
- Finance can pause per account

**Current State**:
- ✅ Edge function: `process-dunning`
- ✅ Invoice fields: `last_reminder_sent_at`, `reminder_count`
- ❌ Not scheduled (needs cron)
- ❌ No Finance pause UI
- ❌ No opt-in/opt-out management

**Gap**: Need scheduled job and Finance controls

---

## ❌ **NOT IMPLEMENTED (Missing Features)**

### 1. Landing Page ❌
**Playbook Requirement**:
- Public landing page with hero, features, pricing, testimonials
- CTA: "Get Started" (contact vendor) + "Sign In"
- Currency toggle (KES/UGX/NGN/ZAR)
- SEO optimized

**Current State**: None - goes straight to auth

**Priority**: Medium (important for marketing but not core functionality)

---

### 2. Mean Score Caching System ❌
**Playbook Requirement**:
- `MeanCache` table with scope (subject/class/department/teacher)
- Recomputed nightly & on grade release
- Powers HOD analytics and teacher comparisons

**Current State**: No caching, calculations done on-the-fly

**Priority**: High (critical for HOD features and performance)

---

### 3. Grading Scale with Country Templates ❌
**Playbook Requirement**:
- Pre-filled grading scales for KE/UG/NG/ZA
- Bands with letter, points, cutoffs, remarks
- Snapshot scale on report card generation
- Format: `[{min:80,max:100,letter:"A",points:12,remark:"Excellent"}...]`

**Current State**: Basic grade scale settings without templates

**Priority**: Medium (nice-to-have for setup wizard)

---

### 4. Timetable Auto-Generator ❌
**Playbook Requirement**:
- Algorithm to generate timetable with constraints
- Teacher max load, room conflicts
- Worker job (background processing)
- Manual drag-drop edits after generation

**Current State**: Only manual slot creation with conflict detection

**Priority**: Low (manual creation works, auto is enhancement)

---

### 5. Offline Queue for Attendance/Grades ❌
**Playbook Requirement**:
- Teachers can mark attendance offline
- Queue syncs when back online
- Replay safe (no duplicates)
- Conflict resolution strategy

**Current State**: Hook exists (`useOfflineSync`) but not fully implemented

**Priority**: High (critical for schools with poor connectivity)

---

### 6. Report Card PDF with QR & Scale Snapshot ❌
**Playbook Requirement**:
- PDF generation with student grades
- QR code with deep link to verify authenticity
- Grading scale snapshot locked at generation time
- Watermarked with school info

**Current State**: PDF generation edge functions exist but not complete

**Priority**: High (needed for grade release workflow)

---

### 7. Vendor Dashboard ❌
**Playbook Requirement**:
- View all tenants
- Approve principal transfer requests
- Manage subscriptions/billing
- Cannot access student data (RLS enforced)

**Current State**: Vendor role exists but no dashboard

**Priority**: High (needed for multi-tenant management)

---

### 8. Assessment Coverage Tracker ❌
**Playbook Requirement**:
- HOD tracks % of planned assessments completed
- Shows which classes/teachers are behind
- Alerts for low coverage

**Current State**: None

**Priority**: Medium (helps HOD monitor progress)

---

### 9. CSV Import with Preview & Dry-Run ❌
**Playbook Requirement**:
- Students: Upload CSV → preview mapping → dry-run validation → commit
- Row-level error reporting
- Audit trail of imports

**Current State**: Bulk enrollment exists but no CSV import

**Priority**: Medium (manual entry works, CSV is convenience)

---

### 10. Sandbox Mode for Communications ❌
**Playbook Requirement**:
- All outbound comms go through sandbox unless Principal toggles "live"
- Prevents accidental sends during testing

**Current State**: No sandbox mode

**Priority**: High (critical for production safety)

---

### 11. Session Management & Device Tracking ❌
**Playbook Requirement**:
- View active sessions
- Revoke sessions per device
- Refresh token rotation

**Current State**: Basic JWT auth without session management

**Priority**: Medium (security enhancement)

---

### 12. Webhook Signature Verification ❌
**Playbook Requirement**:
- M-Pesa/payment webhooks verify signature
- Idempotency store to prevent duplicate processing

**Current State**: Webhook handlers exist without signature verification

**Priority**: High (security critical for payments)

---

### 13. Rate Limiting per Tenant ❌
**Playbook Requirement**:
- SMS/Email rate limits per tenant
- Prevents abuse
- Configurable limits

**Current State**: None

**Priority**: Medium (cost control)

---

### 14. Archive & Copy Forward for Academic Years ❌
**Playbook Requirement**:
- Archive old academic years (locks edits)
- Copy forward: scaffolds Programs/Courses/Sections for new year

**Current State**: Can create new years but no archiving or copying

**Priority**: Low (nice-to-have)

---

## 🔒 **SECURITY & COMPLIANCE GAPS**

### 1. Input Validation ⚠️
**Status**: Partial

**Required**:
- Zod schema validation on all forms (client + server)
- Length limits, character restrictions
- HTML sanitization
- No sensitive data in console logs

**Current State**: Some validation exists but not comprehensive

**Priority**: HIGH (security critical)

---

### 2. RLS Testing ⚠️
**Status**: Policies exist but not tested

**Required**:
- Automated tests verifying each role's access matrix
- Teacher from Tenant A cannot access Tenant B data
- Parent can only see their own children

**Current State**: RLS policies in place but no test suite

**Priority**: HIGH (security critical)

---

### 3. Webhook Security ❌
**Required**:
- Signature verification
- Idempotency keys
- Replay attack prevention

**Current State**: Basic webhook handlers without security

**Priority**: HIGH (payment security)

---

### 4. Password Policy ⚠️
**Required**:
- 10+ chars, 3 character classes
- Breach check via k-anonymity API
- Configurable per tenant

**Current State**: Basic password requirements

**Priority**: Medium

---

### 5. Audit Logging ⚠️
**Status**: Partial

**Required**:
- All sensitive actions logged (who/when/what/old→new)
- Audit log viewer with filtering
- Cannot delete audit logs

**Current State**: Some audit trails (grade_audits, activities) but incomplete

**Priority**: Medium

---

## 📊 **PRIORITY MATRIX**

### 🔴 **CRITICAL (Must Fix for Production)**

1. **Parent Verification Guards** - Security/Privacy requirement
2. **Offline Sync Implementation** - Core functionality for connectivity issues
3. **Webhook Security** - Payment integrity
4. **RLS Testing** - Data isolation
5. **Report Card PDF Generation** - Complete grade workflow
6. **Vendor Dashboard** - Multi-tenant management
7. **Communication Sandbox Mode** - Prevent accidental sends
8. **Input Validation Hardening** - Security

### 🟡 **HIGH (Complete Soon)**

1. **HOD Dashboard & Analytics** - Key role functionality
2. **Mean Score Caching** - Performance & analytics
3. **Grade Workflow Enforcement** - Process compliance
4. **Dunning Scheduler** - Fee collection automation
5. **Principal Transfer UI** - Ownership management

### 🟢 **MEDIUM (Enhancement)**

1. **Landing Page** - Marketing
2. **Country-Specific Grade Templates** - UX improvement
3. **CSV Import with Preview** - Bulk operations
4. **Session Management** - Security enhancement
5. **Assessment Coverage Tracker** - HOD tools
6. **Rate Limiting** - Cost control

### 🔵 **LOW (Nice-to-Have)**

1. **Timetable Auto-Generator** - Manual works fine
2. **Archive Academic Years** - Can do manually
3. **Copy Forward Templates** - Time saver

---

## 📝 **IMPLEMENTATION RECOMMENDATIONS**

### Phase 1: Security & Core Workflows (Week 1-2)
1. Implement parent verification guards
2. Complete webhook signature verification
3. Add RLS test suite
4. Harden input validation
5. Implement communication sandbox mode

### Phase 2: Role-Specific Features (Week 3-4)
1. Build HOD dashboard with mean scores
2. Create mean score caching system
3. Implement grade workflow state machine
4. Build vendor dashboard
5. Complete principal transfer UI

### Phase 3: Production Hardening (Week 5-6)
1. Implement offline sync for attendance/grades
2. Complete report card PDF generation
3. Add session management
4. Implement dunning scheduler
5. Add rate limiting

### Phase 4: Enhancements (Week 7-8)
1. Build landing page
2. Add country-specific templates
3. Implement CSV import with preview
4. Add coverage tracker
5. Polish remaining features

---

## 🎯 **CONCLUSION**

The current implementation is **85% complete** and covers all essential modules. The gaps are primarily in:

1. **Advanced workflows** (grade lifecycle, parent verification)
2. **Role-specific features** (HOD analytics, vendor dashboard)
3. **Production hardening** (security, offline sync, PDF generation)
4. **Nice-to-have enhancements** (landing page, auto-timetable)

**Recommendation**: Focus on Critical and High priorities for production readiness. Medium and Low items can be phased in post-launch based on user feedback.

The system is **functional and usable** as-is but needs the critical items addressed before full production deployment with real student data.
