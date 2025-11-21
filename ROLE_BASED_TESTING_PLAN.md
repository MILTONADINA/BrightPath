# Role-Based UI Testing Plan

## Overview
Systematic testing of all user roles to identify console errors, network errors, layout issues, and missing UI elements.

## User Roles to Test

Based on `app_role` enum and system architecture:

1. **platform_admin** - Platform Admin (Vendor)
2. **owner** - Owner (Tenant Owner)
3. **admin** - School Administrator
4. **principal** - Principal
5. **exam_officer** - Exam Officer
6. **finance** - Finance Officer
7. **hod** - Head of Department
8. **teacher** - Teacher
9. **librarian** - Librarian
10. **student** - Student
11. **parent** - Parent/Guardian

## Testing Checklist Per Role

For each role, test:

### 1. Authentication & Onboarding
- [ ] Sign up / Login works
- [ ] Onboarding flow (if applicable)
- [ ] Profile setup
- [ ] Dashboard loads correctly

### 2. Navigation & Routes
- [ ] All accessible routes load without errors
- [ ] Protected routes redirect correctly
- [ ] Navigation menu shows correct items for role
- [ ] Breadcrumbs work correctly

### 3. Major Views/Pages
- [ ] Dashboard
- [ ] Students (if accessible)
- [ ] Staff (if accessible)
- [ ] Attendance (if accessible)
- [ ] Grades (if accessible)
- [ ] Finance (if accessible)
- [ ] Communication (if accessible)
- [ ] Analytics (if accessible)
- [ ] Settings (if accessible)

### 4. Actions & Operations
- [ ] Create operations (students, staff, invoices, etc.)
- [ ] Edit operations
- [ ] Delete operations
- [ ] View operations
- [ ] Export/Import operations
- [ ] Bulk operations

### 5. Dialogs & Modals
- [ ] All dialogs open within viewport
- [ ] Close buttons accessible
- [ ] Form dialogs work correctly
- [ ] Confirmation dialogs work correctly

### 6. Console Errors
- [ ] No JavaScript errors
- [ ] No React warnings
- [ ] No TypeScript errors
- [ ] No missing dependency warnings

### 7. Network Errors
- [ ] No 400 errors (bad requests)
- [ ] No 401 errors (unauthorized)
- [ ] No 403 errors (forbidden)
- [ ] No 404 errors (not found)
- [ ] No 500 errors (server errors)
- [ ] No failed asset loads

### 8. Layout Issues
- [ ] No overlapping elements
- [ ] No overflow issues
- [ ] Responsive design works
- [ ] Mobile view works
- [ ] Tablet view works
- [ ] Desktop view works

### 9. Missing UI Elements
- [ ] All buttons visible and accessible
- [ ] All forms have proper labels
- [ ] All tables render correctly
- [ ] All charts/graphs render correctly
- [ ] All icons load correctly

## Testing Strategy

### Phase 1: Discovery (Document All Issues)
1. Test each role systematically
2. Document every issue found:
   - Role
   - Page/Component
   - Steps to reproduce
   - Error message (if any)
   - Screenshot (if needed)
   - Severity (Critical, High, Medium, Low)

### Phase 2: Grouping & Prioritization
1. Group issues by:
   - Type (Console errors, Network errors, Layout, Missing UI)
   - Component/Page
   - Root cause
2. Prioritize:
   - Critical: Blocks functionality
   - High: Major functionality impacted
   - Medium: Minor functionality impacted
   - Low: Cosmetic/UX issues

### Phase 3: Batch Fixes
1. Create fix batches:
   - Batch 1: Critical console/network errors
   - Batch 2: Critical layout issues
   - Batch 3: High priority issues
   - Batch 4: Medium priority issues
   - Batch 5: Low priority issues
2. Minimize deployments by grouping related fixes

## Test Accounts Needed

For each role, we need test accounts. Options:
1. Use existing test accounts if available
2. Create new test accounts during testing
3. Use role switching if available in dev environment

## Documentation Format

### Issue Template
```markdown
### Issue #[N]: [Brief Description]
**Role:** [role_name]
**Page/Component:** [page or component name]
**Severity:** [Critical/High/Medium/Low]
**Steps to Reproduce:**
1. Step 1
2. Step 2
3. Step 3

**Expected Behavior:**
[What should happen]

**Actual Behavior:**
[What actually happens]

**Error Message:**
[Console error or network error if applicable]

**Screenshot:**
[If applicable]

**Root Cause:**
[If identified]

**Fix:**
[If fixed]
```

## Testing Tools

- Browser DevTools (Console, Network tab)
- React DevTools (if available)
- Screen capture for screenshots
- Browser zoom testing (50%, 75%, 100%, 125%, 150%, 200%)
- Different screen sizes (mobile, tablet, desktop)
- Different browsers (Chrome, Firefox, Safari, Edge)

## Priority Order

1. **platform_admin** - Highest priority (system-wide access)
2. **owner** - High priority (tenant management)
3. **admin** - High priority (school management)
4. **principal** - High priority (school operations)
5. **finance** - Medium priority (financial operations)
6. **exam_officer** - Medium priority (academic operations)
7. **hod** - Medium priority (department management)
8. **teacher** - Medium priority (classroom operations)
9. **librarian** - Low priority (library operations)
10. **student** - Medium priority (student experience)
11. **parent** - Medium priority (parent experience)

## Expected Outcomes

1. Complete list of all issues across all roles
2. Prioritized fix plan
3. Batch grouping for efficient deployments
4. All critical issues fixed
5. All high priority issues fixed
6. Documentation of remaining medium/low priority issues

