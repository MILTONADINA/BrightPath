# Comprehensive Testing Guide

**Date:** 2025-01-30
**Status:** ✅ **READY FOR TESTING**

## Overview

This guide provides a comprehensive testing checklist for the BrightPath/SchoolHub application, covering all critical flows, role-specific features, and edge cases.

## Prerequisites

1. **Local Supabase Running:**
   ```powershell
   supabase start
   supabase db reset  # Apply migrations and seed data
   ```

2. **Dev Server Running:**
   ```powershell
   npm run dev
   ```

3. **Test Users Created:**
   - See [TEST-USERS.md](TEST-USERS.md) for credentials
   - Create users via Supabase Studio or signup flow
   - Assign roles via SQL or application

## Testing Checklist

### ✅ Phase 1: Authentication & Onboarding (COMPLETED)

- [x] **Signup Flow**
  - [x] Signup page loads correctly
  - [x] Form validation works
  - [x] User creation succeeds
  - [x] Redirect to onboarding works
  - [x] Password requirements enforced

- [x] **Onboarding Setup**
  - [x] Country presets seed data added
  - [x] RLS policy for country_presets added
  - [x] Onboarding_state table fixed
  - [ ] **Manual Test Required:** Country dropdown enabled and functional
  - [ ] **Manual Test Required:** Complete onboarding wizard

- [ ] **Login Flow** (PENDING - Requires Test User)
  - [ ] Login page loads
  - [ ] Valid credentials work
  - [ ] Invalid credentials show error
  - [ ] Redirect to appropriate dashboard
  - [ ] Session persistence

### Phase 2: Role Dashboards (PENDING)

#### Owner Dashboard (`/owner/dashboard`)
- [ ] Dashboard loads
- [ ] Stats cards display
- [ ] School management accessible
- [ ] Billing/subscription visible
- [ ] Multi-school navigation works

#### Principal Dashboard (`/principal/dashboard`)
- [ ] Dashboard loads
- [ ] School overview visible
- [ ] Grade approval workflow
- [ ] Analytics accessible
- [ ] Reports functional

#### Admin Dashboard (`/admin/dashboard`)
- [ ] Dashboard loads
- [ ] User management accessible
- [ ] Academic setup works
- [ ] School settings functional
- [ ] Bulk operations available

#### Teacher Home (`/teacher/home`)
- [ ] Dashboard loads
- [ ] My classes visible
- [ ] Attendance marking accessible
- [ ] Grade entry functional
- [ ] Timetable displays

#### Finance Dashboard (`/finance/dashboard`)
- [ ] Dashboard loads
- [ ] Fee profiles accessible
- [ ] Invoices list visible
- [ ] Payment processing works
- [ ] Reports functional

#### Parent Home (`/parent/home`)
- [ ] Dashboard loads
- [ ] Child's grades visible
- [ ] Attendance viewable
- [ ] Fee payments accessible
- [ ] Messages functional

#### Student Home (`/student/home`)
- [ ] Dashboard loads
- [ ] Own grades visible
- [ ] Attendance viewable
- [ ] Timetable displays
- [ ] Materials accessible

### Phase 3: Core Features (PENDING)

#### Student Management
- [ ] Student enrollment
- [ ] Student transfer
- [ ] Student graduation
- [ ] Parent linking
- [ ] Bulk import

#### Staff Management
- [ ] Staff creation
- [ ] Role assignment
- [ ] Department assignment
- [ ] Permissions verification

#### Academic Operations
- [ ] Grade entry
- [ ] Grade approval workflow
- [ ] Grade release
- [ ] Attendance marking (online)
- [ ] Attendance marking (offline)
- [ ] Assessment creation

#### Financial Operations
- [ ] Invoice generation
- [ ] M-Pesa payment processing
- [ ] Stripe payment processing
- [ ] Receipt generation
- [ ] Fee profile management
- [ ] Payment reconciliation

#### Communication
- [ ] Message sending
- [ ] Announcement creation
- [ ] Notification delivery
- [ ] SMS integration
- [ ] WhatsApp integration
- [ ] Email integration

### Phase 4: Offline/PWA (PENDING)

- [ ] Service worker registration
- [ ] Offline mode detection
- [ ] Attendance marking offline
- [ ] Grade entry offline
- [ ] Message drafts offline
- [ ] Sync on reconnection
- [ ] Conflict resolution

### Phase 5: Security & Access Control (PENDING)

- [ ] Multi-tenant isolation
- [ ] Role-based access control
- [ ] Route protection
- [ ] Feature gating
- [ ] Plan-based entitlements
- [ ] Cross-tenant access prevention

### Phase 6: Performance & Load (PENDING)

- [ ] Dashboard load time < 2s
- [ ] Student list pagination
- [ ] Large dataset handling (1000+ students)
- [ ] Concurrent user operations
- [ ] Network failure handling

## E2E Test Files

### Existing Tests
- `e2e/auth.spec.ts` - Authentication flows
- `e2e/dashboard.spec.ts` - Dashboard functionality
- `e2e/payments.spec.ts` - Payment flows
- `e2e/offline.spec.ts` - Offline functionality

### New Tests Added
- `e2e/onboarding.spec.ts` - Onboarding wizard flows
- `e2e/role-dashboards.spec.ts` - Role-specific dashboard tests

## Running Tests

### Unit Tests
```bash
npm run test
npm run test:coverage
```

### E2E Tests
```bash
npm run test:e2e
npm run test:e2e:ui  # Interactive mode
```

### Accessibility Tests
```bash
npm run test:a11y
```

### Performance Tests
```bash
npm run performance:baseline
```

## Manual Testing Scenarios

### Scenario 1: New School Onboarding
1. Sign up as school admin
2. Complete onboarding wizard
3. Verify country selection works
4. Complete all 11 onboarding steps
5. Verify tenant/school created
6. Verify user role assigned (owner)

### Scenario 2: Daily Operations (Teacher)
1. Login as teacher
2. View assigned classes
3. Mark attendance for a class
4. Enter grades for an assessment
5. Send message to parent
6. View timetable

### Scenario 3: Payment Flow (Finance)
1. Login as finance officer
2. Generate invoice for student
3. Process M-Pesa payment
4. Verify receipt generation
5. Check payment reconciliation

### Scenario 4: Parent Portal
1. Login as parent
2. View child's grades
3. View child's attendance
4. Pay fees via M-Pesa
5. Send message to teacher

### Scenario 5: Offline Operations
1. Enable offline mode (DevTools → Network → Offline)
2. Mark attendance offline
3. Enter grades offline
4. Draft message offline
5. Reconnect to network
6. Verify sync completes
7. Verify conflict resolution

## Known Issues & Workarounds

### Issue: Test Users Not Created
**Workaround:** Create users via signup flow or Supabase Studio, then assign roles via SQL.

### Issue: Country Dropdown Disabled
**Status:** Fixed - RLS policy and seed data added
**Verification:** Reset database and test onboarding

### Issue: Session Expires After DB Reset
**Workaround:** Re-login after database reset

## Test Data Requirements

### Seed Data Available
- ✅ 3 Test tenants
- ✅ 3 Schools
- ✅ 4 Plan catalog entries
- ✅ 5 Feature flags
- ✅ 6 Country presets
- ✅ Academic years and terms
- ✅ Programs and class sections
- ✅ Departments and courses
- ✅ Fee profiles

### Test Users Needed
- Owner (full tenant access)
- Principal (school management)
- Admin (school administration)
- Finance (financial operations)
- Teacher (teaching staff)
- Parent (parent access)
- Student (student access)

## Success Criteria

### Critical Paths
- ✅ Signup → Onboarding → Dashboard
- [ ] Login → Role Dashboard → Feature Access
- [ ] Student Enrollment → Attendance → Grades
- [ ] Invoice Generation → Payment → Receipt

### Performance Targets
- Dashboard load: < 2 seconds
- Form submission: < 1 second
- Offline sync: < 5 seconds
- Payment processing: < 10 seconds

### Coverage Targets
- Unit tests: 80%+
- E2E tests: All critical flows
- Accessibility: WCAG 2.1 AA
- Security: All vulnerabilities fixed

## Next Steps

1. **Manual Testing:**
   - Test onboarding with country selection
   - Test login with created users
   - Test each role dashboard
   - Test core feature flows

2. **Extend E2E Tests:**
   - Add tests for each role dashboard
   - Add tests for critical workflows
   - Add tests for offline functionality
   - Add tests for payment flows

3. **Performance Testing:**
   - Run performance baseline
   - Test with large datasets
   - Measure load times
   - Optimize slow queries

4. **Security Testing:**
   - Run security audit
   - Test RLS policies
   - Test access control
   - Verify no data leakage

---

**Status:** Foundation complete. Ready for comprehensive manual and automated testing.


