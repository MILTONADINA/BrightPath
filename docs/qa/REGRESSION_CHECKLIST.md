# Regression Checklist

**Purpose:** Critical flows to re-run after any fixes to ensure no regressions.

---

## Pre-Fix Baseline

Run this checklist before making any fixes to establish baseline.

---

## Critical Flows

### Authentication
- [ ] Login with valid credentials
- [ ] Login with invalid credentials (should show error)
- [ ] Logout
- [ ] Session persistence

### Navigation
- [ ] Dashboard loads for authenticated user
- [ ] Role-based navigation shows correct items
- [ ] Deep link to protected route redirects to login if not authenticated
- [ ] Deep link works when authenticated

### Student Management
- [ ] View students list
- [ ] Create new student
- [ ] Edit existing student
- [ ] Search/filter students

### Attendance
- [ ] Mark attendance
- [ ] View attendance report

### Grades
- [ ] Enter grades
- [ ] View grades (student view)
- [ ] View grades (parent view)

### Finance
- [ ] View invoices
- [ ] Record payment

### Communication
- [ ] Send message
- [ ] View inbox

---

## After Fix Verification

After each fix, run:

1. The specific test that failed
2. Related module tests
3. Full smoke test

---

## Automation Commands

```bash
# Quick unit tests
npm run test:quick

# Full test suite
npm test

# E2E tests (if configured)
npm run test:e2e

# Type checking
bash scripts/portal-typecheck-ratchet.sh

# Lint
npm run lint
```
