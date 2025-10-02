# Production Readiness Testing Guide

## Overview
This guide covers comprehensive production readiness testing for SchoolHub following the 12-stage validation protocol.

## Quick Start

### 1. Seed Test Data

Navigate to **Owner Console → Test Accounts** tab:

- **Smoke Seed**: Creates 10 students per school (fast, for quick tests)
- **Full Seed**: Creates ~200 students per school (complete production simulation)

### 2. Test Accounts Created

The seed generates:
- **2 Organizations**: Org A, Org B
- **4 Schools**: A1, A2 (Org A), B1, B2 (Org B)
- **Per School**:
  - Principal, Admin, Finance Officer, Exam Officer
  - HOD (Mathematics), Teacher 1, Teacher 2, ICT Support
  - 6 Parents (with email + SMS OTP capabilities)
  - 2 Spotlight Students for portal testing
  - ~200 students (or 10 in smoke mode)
- **1 Owner Account**: owner@vendor.test (with TOTP enabled)

**Default Password**: `Test@2024!` for all accounts

## Testing Stages

### Stage 0: Environment Setup ✅

**Status**: Automated seeding complete  
**Credentials**: Available in Owner Console → Test Accounts

**Manual Steps**:
1. Run smoke seed to verify system
2. Copy test account credentials
3. Verify integration status (M-Pesa, SMS, WhatsApp, Email)

---

### Stage 1: Unit & Contract Tests

**Automated Tests**: `src/tests/production-readiness/`

Run automated unit tests:
```bash
npm run test
```

**Pass Criteria**:
- ✅ 100% pass on critical tests
- ✅ No PII in test logs
- ✅ Stable error codes

---

### Stage 2-3: Auth & RBAC

**Automated Tests**: `auth-rbac.test.ts`

**Test Accounts**:
```
Principal:      principal@a1.test / Test@2024!
Admin:          admin@a1.test / Test@2024!
Finance:        finance@a1.test / Test@2024!
Teacher:        teacher1@a1.test / Test@2024!
Parent:         parent1@a1.test / Test@2024!
Student:        student1@a1.test / Test@2024!
```

**Manual Tests**:
1. Login as each role
2. Verify role-specific menu items
3. Test navigation restrictions
4. Attempt cross-role access (expect 403)
5. Verify session timeout
6. Test logout clears all tokens

**Pass Criteria**:
- ✅ No 401/403 when role is correct
- ✅ Proper error messages on forbidden access
- ✅ Session management works
- ✅ No PII in logs

---

### Stage 4: Functional Click-Throughs

#### A. Principal Onboarding
**Test Path A**:
1. Create account → Verify email → Choose plan → Pay → Setup wizard → Dashboard
2. Verify price shown matches checkout
3. Confirm access only after payment

**Test Path B**:
1. Choose plan → Create account → Pay → Setup wizard → Dashboard
2. Both paths should complete successfully

#### B. Academic Setup
1. Create academic year 2024-2025
2. Create 3 terms (check overlap prevention)
3. Create programs (Grade 9, Grade 10)
4. Create courses
5. Create class sections

**Validation**:
- ✅ No overlapping terms
- ✅ Capacity rules enforced
- ✅ Unique constraints respected

#### C. Students
1. Add single student manually
2. Bulk import CSV (use template)
3. View enrollment status
4. Test student portal login

**Validation**:
- ✅ Admission number uniqueness
- ✅ CSV mapping preview works
- ✅ Dry run shows errors before commit

#### D. Grades Workflow
1. **Exam Officer**: Create assessment
2. **Teacher**: Enter grades (grid + CSV)
3. **HOD**: Verify grades
4. **Exam Officer**: Final verification
5. **Principal**: Release grades
6. Generate PDF report card
7. Verify QR code resolves to read-only view

**Edge Cases**:
- Grade change after HOD verify → requires re-approval
- Simultaneous edits → conflict message
- Released grades → immutable

**Pass Criteria**:
- ✅ All workflow states enforced
- ✅ PDF generates correctly
- ✅ Audit trail complete

#### E. Fees & Payments
1. Create fee profile
2. Generate bulk invoices
3. Record manual payment (cash)
4. Initiate M-Pesa payment (sandbox)
5. Verify receipt generation
6. Test dunning schedule

**M-Pesa Sandbox**:
```
Phone: +254700000001
Amount: 1.00 KES (minimum)
```

**Pass Criteria**:
- ✅ Invoice calculations correct
- ✅ Duplicate payment blocked (idempotency)
- ✅ Receipt PDF downloads
- ✅ Overdue invoices trigger dunning

#### F. Attendance
1. Mark AM/PM attendance
2. Bulk present
3. Add notes
4. Test offline → reconnect sync
5. Generate attendance report

**Pass Criteria**:
- ✅ No duplicate records after sync
- ✅ Per-class and per-student reports
- ✅ Late tracking works

#### G. Communications
1. Create template with variables
2. Preview rendering
3. Send to class/individual
4. Schedule future send
5. Check delivery status

**Test Channels**:
- Email (Resend sandbox)
- SMS (Africa's Talking sandbox)
- WhatsApp (if configured)

**Pass Criteria**:
- ✅ Variables render correctly
- ✅ Delivery statuses recorded
- ✅ Rate limits applied
- ✅ Failed messages retry

#### H. Parent Portal
1. Login as parent
2. View linked children only
3. Check released grades only
4. View fee statements
5. Initiate payment
6. Download receipt

**OTP Testing**:
```
Parent: parent1@a1.test / Test@2024!
OTP Channels: Email + SMS
```

**Pass Criteria**:
- ✅ See only linked children
- ✅ Released grades only
- ✅ Cannot access other data
- ✅ OTP verification works

---

### Stage 5: Negative & Edge Cases

**Tests**:
1. Wrong password → specific error, lockout timer
2. Parent unverified → blocked with banner
3. Exceed seat cap → Free plan blocks, paid warns
4. Feature locked → show upgrade card
5. Lost network mid-save → mutation retry
6. Delete template in use → blocked with message

**Pass Criteria**:
- ✅ Helpful, specific errors
- ✅ No data corruption
- ✅ Audit entries recorded

---

### Stage 6: Security & Multi-Tenancy

**Automated Tests**: `auth-rbac.test.ts` (multi-tenancy section)

**Manual Cross-Tenant Test**:
1. Login as **principal@a1.test**
2. Note tenant ID from profile
3. Attempt to access data from School B1
4. Should see ZERO results (RLS enforced)
5. Login as **principal@b1.test**
6. Verify different tenant ID
7. Confirm cannot see School A1 data

**PDF Tenant Scoping**:
1. Generate report card as School A1
2. Share URL with School B1 user
3. Verify access denied or scoped correctly

**Pass Criteria**:
- ✅ No cross-tenant data leakage
- ✅ RLS policies enforced
- ✅ Signed URLs are tenant-scoped
- ✅ No PII in logs

---

### Stage 7: Performance

**Automated Tests**: `critical-flows.test.ts`

**Manual Tests**:
1. Navigate to Students list (200 records)
2. Measure load time (should be <2s)
3. Search/filter students
4. Paginate through results
5. Generate bulk invoices
6. Export large report

**Pass Criteria**:
- ✅ P95 API latency < 500ms
- ✅ Lists paginate correctly
- ✅ Search debounced
- ✅ No memory leaks

---

### Stage 8: Accessibility

**Manual Keyboard Test**:
1. Use Tab to navigate forms
2. Use Enter to submit
3. Use Escape to close modals
4. Verify focus visible
5. Test screen reader announcements

**Tools**: Axe DevTools, Lighthouse

**Pass Criteria**:
- ✅ Keyboard navigation complete
- ✅ Focus not trapped
- ✅ Form labels programmatic
- ✅ Contrast passes WCAG AA
- ✅ Reduced motion respected

---

### Stage 9: Observability

**Health Checks**:
- API: `/health` (returns green)
- Database connectivity
- Edge functions status

**Logs**:
- PII redacted
- Correlation IDs present
- Structured logging

**Metrics** (Owner Console → Usage):
- p50/p95 latency
- Error rate
- Queue depth
- Webhook success rate

**Pass Criteria**:
- ✅ All health checks green
- ✅ No PII in logs
- ✅ Metrics visible
- ✅ Alerts fire on threshold

---

### Stage 10: Owner Console Operations

**Tests**:
1. Create Organization → Create Schools → Attach plan
2. Generate subscription invoice
3. Custom Plan Builder → verify price parity
4. Multi-school discount applied
5. Approve upgrade request (immediate vs scheduled)
6. Export usage report

**Pass Criteria**:
- ✅ Quotes match invoices
- ✅ Scheduled changes apply correctly
- ✅ Audit trail complete

---

### Stage 11: Country Presets

**Tests**:
1. Create school, select Kenya
2. Verify currency: KES
3. Check date format: DD/MM/YYYY
4. Phone format: +254XXXXXXXXX
5. M-Pesa sandbox available
6. Grading template defaults correct

**Pass Criteria**:
- ✅ Format changes apply
- ✅ No hard-coded FX
- ✅ Messaging guidance accessible

---

### Stage 12: Go/No-Go Gates

**Checklist**:
- [ ] All stages pass with zero Critical/High issues
- [ ] No P0/P1 bugs open
- [ ] P2s triaged with mitigation
- [ ] Runbook ready (rollback, incident response)
- [ ] Support channel operational
- [ ] Production credentials configured
- [ ] Monitoring alerts set
- [ ] Backup/restore tested

## Scoring Rubric

- **Blocker**: Ship stop (data loss, security breach, core function broken)
- **High**: Ship if mitigated (major UX issue, payment failure)
- **Medium**: OK if workaround (minor bug, cosmetic issue)
- **Low**: Polish (nice-to-have, future enhancement)

## Deliverable

**Verification Report** must include:
1. Checklist with evidence links
2. Screenshots/videos of tests
3. Console/network logs (redacted)
4. Known issues list
5. Sign-offs: Engineering, QA, Product, Owner

**Ship when all gates are green.**

## Integration Status

### M-Pesa
- **Sandbox**: Configured ✅ / Not Configured ⚠️
- **Production**: Pending credentials
- **Test Phone**: +254700000001

### SMS (Africa's Talking)
- **Sandbox**: Configured ✅ / Not Configured ⚠️
- **Production**: Pending credentials
- **Test Numbers**: Sandbox only

### WhatsApp
- **Sandbox**: Not Available ⚠️
- **Production**: Pending WhatsApp Business API
- **Fallback**: Graceful degradation

### Email (Resend)
- **Sandbox**: Test domain configured ✅
- **Production**: Pending domain verification
- **Test Email**: Any @test domain

## Common Issues & Solutions

### Issue: "Insufficient permissions"
**Solution**: Check RLS policies, verify role assignment

### Issue: "Payment webhook not received"
**Solution**: Check M-Pesa callback URL, verify idempotency key

### Issue: "PDF generation timeout"
**Solution**: Reduce data size, check edge function logs

### Issue: "Cross-tenant data visible"
**Solution**: RLS policy missing or incorrect

## Next Steps

1. ✅ Run smoke seed
2. ✅ Execute automated tests
3. ⏳ Manual testing (Stages 4-8, 10-11)
4. ⏳ Configure production integrations
5. ⏳ Final security review
6. ⏳ Generate verification report
7. ⏳ Go/No-Go decision
8. ⏳ Deploy to production

---

**Last Updated**: 2025-10-02  
**Status**: Testing Infrastructure Complete  
**Next Milestone**: Complete Manual Testing Stages
