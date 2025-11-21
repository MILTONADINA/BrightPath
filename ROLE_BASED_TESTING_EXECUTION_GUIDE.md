# Role-Based UI Testing - Execution Guide

**Application URL:** https://bright-path-ten.vercel.app/
**Testing Date:** [Fill in]
**Tester:** [Fill in]

## Pre-Testing Setup

### Browser Setup
1. Open Chrome DevTools (F12)
2. Go to Console tab - keep it open to monitor errors
3. Go to Network tab - keep it open to monitor requests
4. Enable "Preserve log" in Network tab
5. Clear console and network logs before each role test

### Test Account Creation
For each role, you'll need a test account. Options:
1. Use existing test accounts if available
2. Create new accounts during testing via signup
3. Use admin panel to create/manage test accounts

---

## Testing Workflow for Each Role

### Step 1: Login
1. Navigate to https://bright-path-ten.vercel.app/
2. Click "Sign in"
3. Enter test account credentials
4. **Check Console:** Look for any errors
5. **Check Network:** Look for failed requests (4xx/5xx)
6. **Document:** Any errors found

### Step 2: Dashboard Check
1. After login, verify dashboard loads
2. **Check Console:** Look for errors
3. **Check Network:** Look for failed requests
4. **Check Layout:** Verify all elements visible, no overlaps
5. **Document:** Any issues found

### Step 3: Navigation Testing
For each navigation item visible to this role:
1. Click the navigation item
2. Wait for page to load
3. **Check Console:** Look for errors
4. **Check Network:** Look for failed requests
5. **Check Layout:** Verify page renders correctly
6. **Document:** Any issues found

### Step 4: Action Testing
For each major action available to this role:
1. Click buttons/links that trigger actions
2. Open dialogs/modals
3. **Check Dialog Position:** Verify dialog is fully visible
4. **Check Console:** Look for errors
5. **Check Network:** Look for failed requests
6. Fill forms (if applicable)
7. Submit forms (if applicable)
8. **Document:** Any issues found

### Step 5: Responsive Testing
1. Resize browser window to mobile size (375px width)
2. Test all major pages
3. Resize to tablet size (768px width)
4. Test all major pages
5. Resize to desktop size (1920px width)
6. Test all major pages
7. **Document:** Any layout issues

### Step 6: Zoom Testing
1. Set browser zoom to 50%
2. Test key pages and dialogs
3. Set browser zoom to 125%
4. Test key pages and dialogs
5. Set browser zoom to 200%
6. Test key pages and dialogs
7. **Document:** Any issues

---

## Role-Specific Testing Checklists

### 1. platform_admin

**Routes to Test:**
- `/platform-admin/dashboard`
- `/platform-admin/tenants`
- `/platform-admin/subscriptions`
- `/platform-admin/transfers`
- `/platform-admin/presets`
- `/platform-admin/feature-flags`
- `/platform-admin/deployments`
- `/platform-admin/audit-logs`

**Actions to Test:**
- [ ] View tenant list
- [ ] Create new tenant
- [ ] Edit tenant
- [ ] View subscriptions
- [ ] Approve/reject transfer requests
- [ ] Manage feature flags
- [ ] View audit logs
- [ ] Export data

**Expected Capabilities:**
- Full system access
- Tenant management
- Subscription management
- Transfer approvals

---

### 2. owner

**Routes to Test:**
- `/owner/dashboard`
- `/owner/schools`
- `/owner/assign-principals`
- `/owner/transfer-requests`
- `/owner/billing`
- `/owner/settings`

**Actions to Test:**
- [ ] View schools list
- [ ] Create new school
- [ ] Assign principals
- [ ] Request principal transfers
- [ ] View billing information
- [ ] Manage settings

**Expected Capabilities:**
- Tenant-level management
- School management
- Principal assignment
- Billing access

---

### 3. admin

**Routes to Test:**
- `/admin/dashboard`
- `/admin/users-roles`
- `/admin/school-settings`
- `/admin/academic-structure`
- `/admin/enrollment`
- `/admin/integrations`
- `/admin/communications-policies`
- `/admin/data-tools`
- `/students`
- `/staff`
- `/departments`
- `/settings`

**Actions to Test:**
- [ ] Manage users and roles
- [ ] Configure school settings
- [ ] Set up academic structure
- [ ] Enroll students
- [ ] Enroll staff
- [ ] Configure integrations (M-Pesa, SMS, Email, SSO)
- [ ] Import/export data
- [ ] Manage departments

**Expected Capabilities:**
- School-level administration
- User management
- System configuration
- Data management

---

### 4. principal

**Routes to Test:**
- `/principal/dashboard`
- `/principal/approvals`
- `/principal/grade-release`
- `/principal/broadcast`
- `/principal/hod-audit`
- `/analytics`
- `/reports`
- `/dashboard`

**Actions to Test:**
- [ ] View dashboard
- [ ] Approve pending requests
- [ ] Release grades
- [ ] Send broadcasts
- [ ] View HOD audit
- [ ] View analytics
- [ ] Generate reports

**Expected Capabilities:**
- School operations oversight
- Grade release authority
- Communication authority
- Analytics access

---

### 5. exam_officer

**Routes to Test:**
- `/exam/dashboard`
- `/exam/assessments-manager`
- `/exam/completeness`
- `/exam/timetable`
- `/exam/reports`

**Actions to Test:**
- [ ] Manage assessments
- [ ] Verify exam grades
- [ ] Check assessment completeness
- [ ] Manage exam timetable
- [ ] Generate exam reports

**Expected Capabilities:**
- Assessment management
- Exam grade verification
- Timetable management
- Report generation

---

### 6. finance

**Routes to Test:**
- `/finance/dashboard`
- `/finance/fee-profiles`
- `/finance/invoices`
- `/finance/payments-receipts`
- `/finance/reconciliation`
- `/finance/reports`
- `/finance/analytics`

**Actions to Test:**
- [ ] Create fee profiles
- [ ] Generate invoices
- [ ] Record payments
- [ ] View receipts
- [ ] Reconcile payments
- [ ] Generate financial reports
- [ ] View financial analytics

**Expected Capabilities:**
- Fee management
- Invoice creation
- Payment processing
- Financial reporting

---

### 7. hod (Head of Department)

**Routes to Test:**
- `/hod/dashboard`
- `/hod/department-courses`
- `/hod/department-grades`
- `/hod/department-communications`
- `/hod/department-staff`
- `/hod/delegations`

**Actions to Test:**
- [ ] View department dashboard
- [ ] Manage department courses
- [ ] Verify department grades
- [ ] Send department communications
- [ ] Manage department staff
- [ ] Create delegations

**Expected Capabilities:**
- Department management
- Grade verification (department level)
- Department communications
- Staff delegation

---

### 8. teacher

**Routes to Test:**
- `/teacher/home`
- `/teacher/my-classes`
- `/teacher/attendance`
- `/teacher/assessments`
- `/teacher/grade-entry`
- `/teacher/materials`
- `/teacher/timetable`
- `/teacher/messages`
- `/teacher/analytics`

**Actions to Test:**
- [ ] View assigned classes
- [ ] Mark attendance
- [ ] Create assessments
- [ ] Enter grades
- [ ] Upload materials
- [ ] View timetable
- [ ] Send/receive messages
- [ ] View class analytics

**Expected Capabilities:**
- Class management
- Attendance marking
- Grade entry
- Material management
- Communication

---

### 9. librarian

**Routes to Test:**
- Library management routes (if available)
- `/dashboard`

**Actions to Test:**
- [ ] Manage library resources
- [ ] Track book loans
- [ ] Manage library settings

**Expected Capabilities:**
- Library resource management
- Loan tracking

---

### 10. student

**Routes to Test:**
- `/student/home`
- `/student/grades`
- `/student/attendance`
- `/student/timetable`
- `/student/materials`
- `/student/fees`
- `/student/announcements`

**Actions to Test:**
- [ ] View own grades
- [ ] View own attendance
- [ ] View timetable
- [ ] Download materials
- [ ] View fees
- [ ] Pay fees
- [ ] View announcements

**Expected Capabilities:**
- View own data only
- Limited actions
- Fee payment

---

### 11. parent

**Routes to Test:**
- `/parent/home`
- `/parent/child-grades`
- `/parent/child-attendance`
- `/parent/child-fees`
- `/parent/messages`
- `/parent/profile`

**Actions to Test:**
- [ ] View child's grades
- [ ] View child's attendance
- [ ] View child's fees
- [ ] Pay child's fees
- [ ] Message teachers
- [ ] Update profile

**Expected Capabilities:**
- View child's data
- Fee payment
- Communication with teachers

---

## Issue Documentation Template

For each issue found, document:

```markdown
### Issue #[N]: [Brief Description]
**Role:** [role_name]
**Page/Component:** [page or component name]
**URL:** [full URL where issue occurred]
**Severity:** [Critical/High/Medium/Low]
**Browser:** [Chrome/Firefox/Safari/Edge]
**Screen Size:** [Mobile/Tablet/Desktop]
**Zoom Level:** [50%/75%/100%/125%/150%/200%]

**Steps to Reproduce:**
1. Step 1
2. Step 2
3. Step 3

**Expected Behavior:**
[What should happen]

**Actual Behavior:**
[What actually happens]

**Console Errors:**
```
[Paste console errors here]
```

**Network Errors:**
```
[Paste network errors here]
```

**Screenshot:**
[If applicable - describe what to screenshot]

**Additional Notes:**
[Any other relevant information]
```

---

## Testing Priority Order

1. **platform_admin** - Test first (highest access level)
2. **owner** - Test second (tenant management)
3. **admin** - Test third (school management)
4. **principal** - Test fourth (school operations)
5. **finance** - Test fifth (financial operations)
6. **exam_officer** - Test sixth (academic operations)
7. **hod** - Test seventh (department management)
8. **teacher** - Test eighth (classroom operations)
9. **student** - Test ninth (student experience)
10. **parent** - Test tenth (parent experience)
11. **librarian** - Test last (specialized role)

---

## Common Issues to Watch For

### Console Errors
- JavaScript errors
- React warnings
- TypeScript errors
- Missing dependency warnings
- Unhandled promise rejections

### Network Errors
- 400 (Bad Request) - Check request payload
- 401 (Unauthorized) - Check authentication
- 403 (Forbidden) - Check permissions
- 404 (Not Found) - Check route/endpoint
- 500 (Server Error) - Check server logs
- CORS errors
- Timeout errors

### Layout Issues
- Overlapping elements
- Elements cut off
- Horizontal scroll on mobile
- Dialogs off-screen
- Buttons not clickable
- Forms not accessible
- Tables overflowing

### Missing UI Elements
- Buttons not visible
- Forms missing labels
- Icons not loading
- Images not loading
- Tables not rendering
- Charts not rendering

---

## Testing Efficiency Tips

1. **Batch Similar Tests:** Test all dialogs together, all forms together, etc.
2. **Use Browser Bookmarks:** Bookmark key pages for quick navigation
3. **Take Screenshots:** Screenshot issues immediately for documentation
4. **Document as You Go:** Don't wait until the end to document issues
5. **Test Responsive Last:** After fixing critical issues, test responsive
6. **Group Fixes:** Fix related issues together to minimize deployments

---

## Post-Testing Actions

1. **Review All Issues:** Go through documented issues
2. **Group by Type:** Group console errors, network errors, layout issues
3. **Prioritize:** Mark issues as Critical, High, Medium, Low
4. **Create Fix Batches:** Group related fixes together
5. **Update ROLE_BASED_TESTING_ISSUES.md:** Add all documented issues
6. **Create Fix Plan:** Plan which batches to fix first

---

## Next Steps After Testing

1. Review `ROLE_BASED_TESTING_ISSUES.md` for all documented issues
2. Group issues by type and priority
3. Create fix batches (see ROLE_BASED_TESTING_PLAN.md)
4. Fix issues in batches
5. Re-test after each batch
6. Update documentation

