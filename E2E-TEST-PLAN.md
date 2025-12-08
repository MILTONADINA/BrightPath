# E2E Test Plan

## Test Environment

- **Browser**: Chromium (primary), Firefox, Safari
- **Devices**: Desktop, iPhone 12, Pixel 5
- **Framework**: Playwright

## Test Categories

### 1. Authentication (4 tests)

- [ ] Login with valid credentials
- [ ] Login with invalid credentials
- [ ] Password reset flow
- [ ] MFA enrollment and login

### 2. Navigation (6 tests)

- [ ] Landing page loads
- [ ] Dashboard accessible after login
- [ ] Sidebar navigation works
- [ ] Breadcrumbs accurate
- [ ] Mobile menu toggle
- [ ] Back/forward navigation

### 3. Student Management (7 tests)

- [ ] View student list
- [ ] Create new student
- [ ] Edit student details
- [ ] Delete student
- [ ] Search students
- [ ] Filter by class
- [ ] Export to CSV

### 4. Assessments & Grades (6 tests)

- [ ] Create assessment
- [ ] Record grades
- [ ] View grade summary
- [ ] Generate report card
- [ ] Verify grade calculations
- [ ] Bulk grade entry

### 5. Financial (8 tests)

- [ ] View fee structure
- [ ] Create invoice
- [ ] Record payment (M-Pesa)
- [ ] Record payment (manual)
- [ ] View payment history
- [ ] Generate receipt
- [ ] Fee defaulter report
- [ ] Financial summary

### 6. PWA/Offline (5 tests)

- [ ] Service worker registers
- [ ] App installable
- [ ] Offline data access
- [ ] Mutation queuing
- [ ] Sync on reconnect

### 7. Mobile Responsiveness (10 tests)

- [ ] Forms usable on mobile
- [ ] Tables scroll horizontally
- [ ] Touch targets 44px minimum
- [ ] No horizontal overflow
- [ ] Bottom navigation visible

## Running E2E Tests

```bash
# All tests
npm run test:e2e

# Specific test file
npx playwright test e2e/navigation.spec.ts

# Update snapshots
npx playwright test --update-snapshots

# Debug mode
npx playwright test --debug
```

## Test Data

Tests use dedicated test users that must be provisioned:

```bash
npx tsx scripts/create-test-users.ts
```

## CI Integration

E2E tests run on every PR with:

- Test database seeded
- All browsers tested
- Failure artifacts saved
