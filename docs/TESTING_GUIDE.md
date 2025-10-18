# Testing Guide for SchoolHub RBAC

## Overview

This guide covers testing strategies for the Role-Based Access Control (RBAC) system in SchoolHub.

## Test Structure

```
tests/
├── rbac/
│   ├── grade-workflow.spec.ts       # Grade release workflow tests
│   ├── messaging-scope.spec.ts      # Messaging permission tests
│   ├── role-hierarchy.spec.ts       # Role inheritance tests
│   └── rls-policies.spec.ts         # Database policy tests
├── unit/
│   ├── validations.test.ts          # Zod schema tests
│   └── rbac-helpers.test.ts         # Helper function tests
└── integration/
    ├── auth-flow.spec.ts            # Authentication tests
    └── multi-role.spec.ts           # Multi-role user tests
```

## Running Tests

### All Tests
```bash
npm run test
```

### E2E Tests Only
```bash
npm run test:e2e
```

### Unit Tests Only
```bash
npm run test:unit
```

### Specific Test File
```bash
npx playwright test tests/rbac/grade-workflow.spec.ts
```

### With UI
```bash
npx playwright test --ui
```

### Debug Mode
```bash
npx playwright test --debug
```

## Test Data Setup

### Seeding Test Data

Run before tests to populate with test users and data:

```bash
npm run db:seed:test
```

This creates:
- 1 Platform Admin
- 1 Owner
- 1 School Admin
- 1 Principal
- 1 Exam Officer
- 2 HODs (Math, Science)
- 5 Teachers
- 10 Parents
- 30 Students
- Sample assessments in various workflow states

### Test User Credentials

All test users have password: `TestPassword123!`

| Role | Email | Password |
|------|-------|----------|
| Platform Admin | platformadmin@test.school | TestPassword123! |
| Owner | owner@test.school | TestPassword123! |
| Admin | admin@test.school | TestPassword123! |
| Principal | principal@test.school | TestPassword123! |
| Exam Officer | exam@test.school | TestPassword123! |
| HOD (Math) | hod@test.school | TestPassword123! |
| HOD (Science) | hod-science@test.school | TestPassword123! |
| Teacher | teacher@test.school | TestPassword123! |
| Parent | parent@test.school | TestPassword123! |
| Student | student@test.school | TestPassword123! |

## Test Scenarios

### Grade Workflow Tests

#### 1. Teacher Submit Flow
```typescript
test('Teacher can submit grades for assigned class', async ({ page }) => {
  // Login as teacher
  // Navigate to assigned class
  // Enter grades
  // Submit for verification
  // Verify status change
});
```

**Expected Behavior:**
- Teacher can only see assigned classes
- Grade entry validation enforced
- Submit button appears after grades entered
- Status changes to "submitted"
- Workflow event logged

#### 2. HOD Verification Flow
```typescript
test('HOD can verify department grades', async ({ page }) => {
  // Login as HOD
  // Navigate to submitted assessment in department
  // Verify grades
  // Verify status change
});
```

**Expected Behavior:**
- HOD sees only department assessments
- Verify button appears for submitted assessments
- Comment required for verification
- Status changes to "hod_verified"
- Audit trail updated

#### 3. Exam Officer Verification Flow
```typescript
test('Exam Officer can verify after HOD', async ({ page }) => {
  // Login as exam officer
  // Navigate to HOD-verified assessment
  // Verify grades
  // Verify status change
});
```

**Expected Behavior:**
- Exam verify button disabled until HOD verified
- Tooltip explains required prior status
- Comment required for verification
- Status changes to "exam_verified"

#### 4. Principal Release Flow
```typescript
test('Principal can release verified grades', async ({ page }) => {
  // Login as principal
  // Navigate to exam-verified assessment
  // Release grades
  // Verify status change
});
```

**Expected Behavior:**
- Release button only visible after exam verification
- Comment required for release
- Status changes to "released"
- Grades become visible to students/parents

#### 5. Student View Restriction
```typescript
test('Student can only view released grades', async ({ page }) => {
  // Login as student
  // View grades page
  // Verify only released grades visible
});
```

**Expected Behavior:**
- Unreleased grades not visible
- Released grades show score and remarks
- Links to view detailed report card

### Messaging Scope Tests

#### 1. Teacher Class Scope
```typescript
test('Teacher can message students in their class', async ({ page }) => {
  // Login as teacher
  // Compose message to class
  // Verify success
});
```

**Expected Behavior:**
- Class selection limited to assigned classes
- Student list filtered to selected class
- Parent recipients include students' guardians
- Message sent successfully

#### 2. HOD Department Scope
```typescript
test('HOD can message department teachers', async ({ page }) => {
  // Login as HOD
  // Compose message to department
  // Verify department auto-selected
});
```

**Expected Behavior:**
- Department auto-selected to HOD's department
- Cannot change to other department
- Teacher list filtered to department
- Bulk messaging allowed

#### 3. Principal Broadcast
```typescript
test('Principal can broadcast to all staff', async ({ page }) => {
  // Login as principal
  // Compose school-wide message
  // Verify recipient count
});
```

**Expected Behavior:**
- Can select "All Staff" option
- Recipient count shows all staff members
- Bulk messaging allowed
- Success message confirms delivery

#### 4. Parent Restrictions
```typescript
test('Parent can only message class teacher and principal', async ({ page }) => {
  // Login as parent
  // Verify limited recipient options
  // Verify bulk messaging disabled
});
```

**Expected Behavior:**
- Recipient dropdown shows only class teacher and principal
- Bulk checkbox not visible
- Max 5 recipients enforced
- Message sent successfully to allowed recipients

### Role Hierarchy Tests

#### 1. Permission Inheritance
```typescript
test('Principal inherits teacher permissions', async ({ page }) => {
  // Login as principal
  // Verify access to teacher features
  // Verify access to principal-only features
});
```

**Expected Behavior:**
- Can access attendance, grades (teacher features)
- Can access school reports (principal feature)
- Can release grades (principal-only action)

#### 2. Department Scoping
```typescript
test('HOD can only verify within department', async ({ page }) => {
  // Login as HOD
  // Verify can access department grades
  // Verify cannot access other department
});
```

**Expected Behavior:**
- Department grades list shows only own department
- Verify button disabled for other departments
- Error message explains department restriction

#### 3. Class Assignment
```typescript
test('Teacher can only access assigned classes', async ({ page }) => {
  // Login as teacher
  // Verify class list shows assignments
  // Try to access unassigned class
});
```

**Expected Behavior:**
- Class list filtered to assignments
- Direct URL access to unassigned class blocked
- Error message explains access restriction

## Validation Tests

### Client-Side Validation

```typescript
test('Invalid score is rejected', async ({ page }) => {
  // Enter score > 100
  // Verify error message
  // Verify submit disabled
});
```

**Test Cases:**
- Score > max marks
- Negative score
- Non-numeric score
- Empty required fields
- Invalid email format
- Invalid phone format
- Character length limits

### Server-Side Validation

```typescript
test('Server rejects invalid data', async ({ page }) => {
  // Submit form with invalid data (bypassing client validation)
  // Verify server error response
});
```

**Test Cases:**
- Same as client-side plus:
- SQL injection attempts
- XSS attempts
- Invalid UUIDs
- Mismatched relationships
- Role escalation attempts

## RLS Policy Tests

### Database-Level Access Control

```typescript
test('Teacher cannot query other classes via RLS', async () => {
  // Connect as teacher user
  // Attempt to query all students
  // Verify only assigned class students returned
});
```

**Test Cases:**
- Table-level access (can access table at all)
- Row-level filtering (only sees permitted rows)
- Column-level access (sensitive fields hidden)
- Write permissions (can insert/update/delete)

### Policy Coverage Matrix

| Table | Teacher | HOD | Principal | Admin | Student | Parent |
|-------|---------|-----|-----------|-------|---------|--------|
| grades | Own sections | Own dept | All | All | Own (released) | Child (released) |
| assessments | Own sections | Own dept | All | All | None | None |
| students | Own sections | All | All | All | Self | Child |
| staff | View all | View all | View all | Manage | None | None |

## Performance Tests

### Load Testing

```typescript
test('Grade workflow handles 100 concurrent submissions', async () => {
  // Simulate 100 teachers submitting grades
  // Verify all succeed
  // Verify audit trail complete
});
```

### Response Time Benchmarks

- Page load: < 2s
- Form submission: < 1s
- Grade query: < 500ms
- Validation: < 100ms

## Security Tests

### Authorization Bypass Attempts

```typescript
test('Direct URL access blocked for unauthorized role', async ({ page }) => {
  // Login as student
  // Try to access /admin/settings
  // Verify blocked with 403
});
```

### Session Hijacking

```typescript
test('Expired session redirects to login', async ({ page }) => {
  // Login
  // Expire session manually
  // Attempt protected action
  // Verify redirect to login
});
```

### Role Escalation

```typescript
test('Cannot escalate role via API manipulation', async () => {
  // Login as teacher
  // Attempt to assign admin role via API
  // Verify rejected with 403
});
```

## Continuous Integration

### GitHub Actions Workflow

```yaml
name: Test Suite

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
      - run: npm ci
      - run: npm run test:unit
      - run: npx playwright install
      - run: npm run test:e2e
      - uses: actions/upload-artifact@v3
        if: failure()
        with:
          name: test-results
          path: test-results/
```

## Debugging Failed Tests

### Common Issues

1. **Timing Issues**
   - Use `page.waitForSelector()` instead of `page.click()` directly
   - Add explicit waits for API calls
   - Check for animation/transition completion

2. **RLS Policy Failures**
   - Verify user role assignments in test data
   - Check policy predicate matches test scenario
   - Confirm helper functions return expected values

3. **Validation Errors**
   - Verify schema matches database constraints
   - Check error message locators match actual text
   - Confirm validation runs on both client and server

### Debug Commands

```bash
# Run single test in debug mode
npx playwright test tests/rbac/grade-workflow.spec.ts:10 --debug

# Generate test report
npx playwright show-report

# Record new test
npx playwright codegen http://localhost:8080
```

## Test Coverage Goals

- **Unit Tests**: 80%+ coverage
- **Integration Tests**: All critical workflows
- **E2E Tests**: All user journeys for each role
- **RLS Tests**: 100% policy coverage

## Best Practices

1. **Isolation**: Each test should be independent
2. **Cleanup**: Reset state after each test
3. **Readability**: Use descriptive test names
4. **Assertions**: Verify both success and failure cases
5. **Documentation**: Comment complex test logic
6. **Maintenance**: Update tests with code changes

## Troubleshooting

### Test Failing Locally

1. Check if test data seeded correctly
2. Verify Supabase connection
3. Clear browser cache/storage
4. Run single test to isolate issue

### Test Passing Locally but Failing in CI

1. Check environment variables
2. Verify database migrations applied
3. Check for timing/race conditions
4. Review CI logs for specific errors
