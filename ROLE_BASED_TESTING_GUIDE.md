# Role-Based Testing Guide - BrightPath / SchoolHub Africa

**Purpose**: Comprehensive testing guide for all role-specific user journeys
**Status**: Ready for execution once test accounts are created
**Last Updated**: 2025-01-17

---

## Prerequisites

### Test Account Requirements

You will need test accounts for each of the following roles:

1. **Platform Admin** - Full system access
2. **Owner** - Network/group of schools
3. **Principal** - School head
4. **Admin** - School administrator
5. **Exam Officer** - Exams and assessments
6. **HOD** - Head of Department
7. **Finance Officer** - Financial operations
8. **Teacher** - Teaching staff
9. **Parent** - Guardian of students
10. **Student** - Enrolled student

### Test Environment

- **URL**: https://bright-path-ten.vercel.app/
- **Browser**: Chrome (latest) with DevTools open
- **Network**: Test both online and offline modes
- **Device**: Test on desktop and mobile

---

## Testing Protocol

For each role, follow this pattern:

1. **Login** → Verify redirect to correct dashboard
2. **Navigation** → Test all menu items accessible to that role
3. **CRUD Operations** → Create, read, update, delete where applicable
4. **Permissions** → Try to access routes you shouldn't have access to
5. **Console** → Check for JavaScript errors
6. **Network** → Verify no 404s or 500s
7. **Offline** → Test offline functionality (attendance, grades)

---

## 1. PLATFORM ADMIN Testing

**Login Credentials**: [Platform Admin Test Account]

### Routes to Test

| Route | Expected Behavior | Test Actions |
|-------|-------------------|--------------|
| `/platform-admin` or `/platform-admin/dashboard` | Platform dashboard with system-wide metrics | - View tenant count<br/>- Check system health indicators |
| `/platform-admin/tenants` | List of all tenants | - Search for tenant<br/>- View tenant details<br/>- Check tenant statuses |
| `/platform-admin/subscriptions` | Subscription management | - View all subscriptions<br/>- Filter by plan<br/>- Check renewal dates |
| `/platform-admin/transfers` | Principal transfer requests | - View pending requests<br/>- Approve/reject transfers<br/>- Check audit trail |
| `/platform-admin/presets` | Country presets configuration | - View presets by country<br/>- Add new preset<br/>- Edit existing preset |
| `/platform-admin/feature-flags` | Feature flag management | - Toggle feature flags<br/>- Set tenant-specific overrides<br/>- View flag usage |
| `/platform-admin/deployments` | Deployment history | - View recent deployments<br/>- Check deployment status<br/>- Roll back if needed |
| `/platform-admin/audit-logs` | System audit logs | - Search logs by tenant<br/>- Filter by action type<br/>- Export logs |

### Expected Capabilities
✅ Full access to all tenants
✅ Impersonate any user (with audit logging)
✅ Manage subscriptions globally
✅ Access system-wide analytics

### Security Tests
❌ Should NOT be able to access without platform_admin role
✅ All impersonation actions logged to audit trail
✅ Cannot bypass RLS even as platform admin

---

## 2. OWNER (Network/Group) Testing

**Login Credentials**: [Owner Test Account]

### Routes to Test

| Route | Expected Behavior | Test Actions |
|-------|-------------------|--------------|
| `/owner/console` or `/owner/dashboard` | Network dashboard | - View all schools in network<br/>- Check aggregate metrics |
| `/owner/schools` | Schools directory | - Add new school<br/>- Edit school details<br/>- Suspend/reactivate school |
| `/owner/assign-principals` | Principal assignments | - Assign principal to school<br/>- Reassign principal<br/>- Create transfer request |
| `/owner/transfer-requests` | Transfer requests list | - View pending transfers<br/>- Request transfer<br/>- Track request status |
| `/owner/billing` | Organization billing | - View invoice history<br/>- Update payment method<br/>- Check subscription status |
| `/owner/settings` | Organization settings | - Edit organization profile<br/>- Manage network preferences<br/>- Configure defaults |

### Test Scenarios
1. **Add New School**: Create school → assign principal → verify school appears in list
2. **Principal Transfer**: Request transfer → verify approval workflow → check audit logs
3. **Network Analytics**: View network-wide reports → compare schools → export data
4. **Billing**: Update payment method → view invoices → download receipts

---

## 3. PRINCIPAL Testing

**Login Credentials**: [Principal Test Account]

### Routes to Test

| Route | Expected Behavior | Test Actions |
|-------|-------------------|--------------|
| `/principal/dashboard` | School overview dashboard | - View school metrics<br/>- Check pending approvals<br/>- View recent activity |
| `/principal/approvals` | Pending approvals queue | - Approve grade submissions<br/>- Approve staff leave<br/>- Review expenses |
| `/principal/grade-release` | Grade release management | - View verified grades<br/>- Release grades to students<br/>- Send notifications |
| `/principal/broadcast` | School-wide announcements | - Send school broadcast<br/>- Schedule announcement<br/>- View delivery status |
| `/principal/reports` | School reports | - View attendance reports<br/>- Check grade distributions<br/>- Export reports |
| `/principal/hod-audit` | HOD audit tool | - Review HOD activities<br/>- Check department data quality<br/>- View verification logs |

### Test Scenarios
1. **Grade Release Flow**: Teacher enters → HOD verifies → Exam officer verifies → Principal releases
2. **Broadcast Message**: Compose → select recipients → send → verify delivery
3. **Reports**: Generate attendance report → filter by class → export PDF
4. **Approvals**: Review pending → approve → verify notification sent

---

## 4. ADMIN/SCHOOL ADMIN Testing

**Login Credentials**: [Admin Test Account]

### Routes to Test

| Route | Expected Behavior | Test Actions |
|-------|-------------------|--------------|
| `/admin/dashboard` | Admin dashboard | - View system status<br/>- Check configuration warnings<br/>- Access quick actions |
| `/admin/users-roles` | User and role management | - Invite staff<br/>- Assign roles<br/>- Manage permissions |
| `/admin/school-settings` | School configuration | - Edit school details<br/>- Update academic year<br/>- Configure terms |
| `/admin/academic-structure` | Academic structure setup | - Create classes<br/>- Define programs<br/>- Manage subjects |
| `/admin/enrollment` | Enrollment management | - Enroll students<br/>- Assign to classes<br/>- Bulk operations |
| `/admin/integrations` | External integrations | - Configure M-Pesa<br/>- Set up SMS provider<br/>- Connect email |
| `/admin/communications-policies` | Communication policies | - Set messaging rules<br/>- Configure permissions<br/>- Define templates |
| `/admin/data-tools` | Data import/export tools | - Import students CSV<br/>- Export data<br/>- Run data migrations |

### Test Scenarios
1. **Onboarding New School Year**: Create academic year → define terms → create classes → enroll students
2. **Staff Onboarding**: Invite staff → assign role → verify they can log in
3. **Integration Setup**: Configure M-Pesa → test connection → record test payment
4. **Bulk Import**: Download CSV template → fill with data → import → verify no errors

---

## 5. TEACHER Testing

**Login Credentials**: [Teacher Test Account]

### Routes to Test

| Route | Expected Behavior | Test Actions |
|-------|-------------------|--------------|
| `/teacher/home` | Teacher dashboard | - View today's schedule<br/>- Check pending tasks<br/>- Access quick actions |
| `/teacher/my-classes` | Assigned classes | - View class list<br/>- See student roster<br/>- Access class details |
| `/teacher/attendance` | Attendance marking | - Mark attendance (online)<br/>- Mark attendance (offline)<br/>- View history |
| `/teacher/assessments` | Assessment creation | - Create assessment<br/>- Set grading scale<br/>- Assign to class |
| `/teacher/grade-entry` | Grade entry interface | - Enter grades<br/>- Submit for verification<br/>- View submission status |
| `/teacher/materials` | Course materials | - Upload material<br/>- Organize by topic<br/>- Share with students |
| `/teacher/timetable` | Teacher timetable | - View weekly schedule<br/>- Check room assignments<br/>- Export timetable |
| `/teacher/messages` | Messaging interface | - Message parent<br/>- Message students<br/>- View conversation history |
| `/teacher/analytics` | Teacher analytics | - View class performance<br/>- Check attendance trends<br/>- Identify at-risk students |

### Test Scenarios - OFFLINE FOCUS
1. **Offline Attendance**:
   - Disconnect internet
   - Mark attendance for class
   - Verify "Saved offline" message
   - Reconnect internet
   - Verify auto-sync occurs
   - Check server has data

2. **Offline Grade Entry**:
   - Go offline
   - Enter grades for assessment
   - Save locally
   - Go online
   - Verify sync + no conflicts

3. **Message Parents**: Select parent → compose message → send → verify delivery

4. **Upload Material**: Select PDF → add description → upload → verify students can access

---

## 6. FINANCE OFFICER Testing

**Login Credentials**: [Finance Test Account]

### Routes to Test

| Route | Expected Behavior | Test Actions |
|-------|-------------------|--------------|
| `/finance/dashboard` | Finance dashboard | - View revenue metrics<br/>- Check outstanding balances<br/>- See recent payments |
| `/finance/fee-profiles` | Fee structure management | - Create fee profile<br/>- Add fee items<br/>- Assign to program |
| `/finance/invoices` | Invoice management | - Create invoice<br/>- Bulk invoice creation<br/>- Void invoice |
| `/finance/payments-receipts` | Payment recording | - Record M-Pesa payment<br/>- Record cash payment<br/>- Generate receipt |
| `/finance/reconciliation` | Payment reconciliation | - Match M-Pesa transactions<br/>- Resolve discrepancies<br/>- Mark as reconciled |
| `/finance/reports` | Financial reports | - Generate fee collection report<br/>- View outstanding balances<br/>- Export statements |

### Test Scenarios - PAYMENT FOCUS
1. **Create Invoice Flow**:
   - Select student/class
   - Add fee items (tuition + transport)
   - Set due date
   - Generate invoice
   - Send notification to parent

2. **Record M-Pesa Payment**:
   - Receive M-Pesa notification
   - Find invoice
   - Record payment with transaction code
   - Verify auto-reconciliation
   - Generate receipt
   - Send receipt to parent

3. **Payment Plan**: Create payment plan → set installments → track payments

4. **Financial Reporting**: Generate term report → filter by class → export PDF

---

## 7. PARENT Testing

**Login Credentials**: [Parent Test Account]

### Routes to Test

| Route | Expected Behavior | Test Actions |
|-------|-------------------|--------------|
| `/parent/home` | Parent dashboard | - View child selector (if multiple)<br/>- See child summary<br/>- Check notifications |
| `/parent/child-grades` | Child's grades | - View grades by subject<br/>- Download report card<br/>- See teacher comments |
| `/parent/child-attendance` | Child's attendance | - View attendance history<br/>- See absence reasons<br/>- Check attendance rate |
| `/parent/child-fees` | Fee management | - View invoices<br/>- Make payment via M-Pesa<br/>- Download receipts |
| `/parent/messages` | Parent-teacher communication | - View messages from teachers<br/>- Reply to messages<br/>- Send inquiry |
| `/parent/profile` | Parent profile | - Update contact info<br/>- Change password<br/>- Set notification preferences |

### Test Scenarios - PARENT UX FOCUS
1. **Fee Payment (M-Pesa)**:
   - View outstanding invoice
   - Click "Pay Now"
   - Select M-Pesa
   - Enter amount (full or partial)
   - Complete STK Push on phone
   - Verify payment confirmation
   - Download receipt

2. **View Report Card**:
   - Navigate to grades
   - Select term
   - View grades by subject
   - Download PDF report card
   - Verify all grades visible

3. **Message Teacher**:
   - Find child's teacher
   - Compose message
   - Send inquiry
   - Receive response

---

## 8. STUDENT Testing

**Login Credentials**: [Student Test Account]

### Routes to Test

| Route | Expected Behavior | Test Actions |
|-------|-------------------|--------------|
| `/student/home` | Student dashboard | - View today's timetable<br/>- Check announcements<br/>- See upcoming assessments |
| `/student/grades` | View own grades | - View grades by subject<br/>- See overall average<br/>- Download report card |
| `/student/attendance` | View own attendance | - Check attendance record<br/>- See absence history<br/>- View attendance rate |
| `/student/timetable` | View timetable | - See weekly schedule<br/>- Check room numbers<br/>- Export timetable |
| `/student/materials` | Course materials | - Access materials by subject<br/>- Download files<br/>- View teacher notes |
| `/student/fees` | View fee status | - Check outstanding balance<br/>- View payment history<br/>- Download receipts |
| `/student/announcements` | School announcements | - View announcements<br/>- Filter by category<br/>- Mark as read |

### Test Scenarios - STUDENT UX
1. **Check Grades**: Login → view grades → verify only own grades visible
2. **Download Material**: Find subject → browse materials → download PDF
3. **View Timetable**: Check today's classes → note room numbers
4. **Fee Status**: View balance → see payment history

---

## 9. EXAM OFFICER Testing

**Login Credentials**: [Exam Officer Test Account]

### Routes to Test

| Route | Expected Behavior | Test Actions |
|-------|-------------------|--------------|
| `/exam/dashboard` | Exam officer dashboard | - View assessment overview<br/>- Check pending verifications<br/>- See exam schedule |
| `/exam/assessments-manager` | Assessment management | - Create assessment<br/>- Set weightings<br/>- Assign to classes |
| `/exam/completeness` | Completeness check | - Check missing grades<br/>- View submission status<br/>- Send reminders to teachers |
| `/exam/timetable` | Exam timetable | - Create exam schedule<br/>- Assign rooms<br/>- Resolve conflicts |
| `/exam/reports` | Exam reports | - Generate grade distribution<br/>- View class averages<br/>- Export results |

### Test Scenarios
1. **Grade Verification Flow**: Teacher submits → View in queue → Verify → Forward to Principal
2. **Completeness Check**: Run report → identify missing grades → notify teachers
3. **Exam Schedule**: Create timetable → assign rooms → check conflicts → publish

---

## 10. HOD (Head of Department) Testing

**Login Credentials**: [HOD Test Account]

### Routes to Test

| Route | Expected Behavior | Test Actions |
|-------|-------------------|--------------|
| `/hod/dashboard` | HOD dashboard | - View department overview<br/>- Check staff performance<br/>- See pending verifications |
| `/hod/department-courses` | Department courses | - View all courses<br/>- Assign teachers<br/>- Manage course materials |
| `/hod/department-grades` | Department grade verification | - Review submitted grades<br/>- Verify or reject<br/>- Add comments |
| `/hod/department-communications` | Department messaging | - Message department teachers<br/>- Message department students<br/>- View message history |

### Test Scenarios
1. **Grade Verification**: Teacher submits → Review grades → Verify → Pass to Exam Officer
2. **Department Messaging**: Select all department teachers → send announcement → verify delivery
3. **Course Management**: Assign teacher to course → verify teacher can access

---

## Shared/Common Routes Testing

Test these routes with appropriate roles (admin, principal, teacher, etc.):

| Route | Roles with Access | Test Actions |
|-------|-------------------|--------------|
| `/students` | admin, principal, teacher, finance | - View student list<br/>- Search students<br/>- Add/edit student |
| `/staff` | admin, principal | - View staff list<br/>- Invite staff<br/>- Manage roles |
| `/departments` | admin, principal, HOD | - View departments<br/>- Add department<br/>- Assign HOD |
| `/settings` | admin, principal, all staff | - View role-appropriate settings<br/>- Update profile<br/>- Change password |
| `/reports` | admin, principal, finance, exam | - Access role-specific reports<br/>- Generate custom reports<br/>- Export data |
| `/analytics` | admin, principal, finance | - View analytics dashboard<br/>- Access role-appropriate metrics<br/>- Export charts |

---

## Offline/PWA Testing

### Offline Sync Test Protocol

**Setup**:
1. Login as Teacher
2. Open Chrome DevTools → Network tab
3. Enable "Offline" mode

**Test Scenarios**:

1. **Offline Attendance Marking**:
   - Go to `/teacher/attendance`
   - Mark attendance for a class
   - Verify "Saved offline" toast appears
   - Check IndexedDB has queued operation
   - Go online (disable offline mode)
   - Verify "Syncing..." indicator
   - Confirm "Sync complete" toast
   - Verify data on server

2. **Offline Grade Entry**:
   - Same pattern as attendance
   - Enter grades while offline
   - Verify local save
   - Sync when online
   - Check for conflicts (if another user edited)

3. **PWA Installation**:
   - Visit site in Chrome
   - Wait for install prompt (or manually trigger)
   - Click "Install App"
   - Verify app icon on home screen/desktop
   - Launch as PWA
   - Verify full-screen mode
   - Test offline functionality

---

## Permission Testing (Negative Tests)

For each role, attempt to access routes they SHOULD NOT have access to:

1. **Teacher tries to access** `/admin/dashboard`
   - Expected: Redirect to `/teacher/home` with toast message "You don't have access to that page"

2. **Parent tries to access** `/finance/dashboard`
   - Expected: Redirect to `/parent/home`

3. **Student tries to access** `/teacher/grade-entry`
   - Expected: Redirect to `/student/home`

4. **Finance tries to access** `/principal/grade-release`
   - Expected: Redirect to `/finance/dashboard`

**Test ALL role combinations** - create a matrix and test systematically.

---

## Console & Network Monitoring

For EVERY page tested, monitor:

### Console (Chrome DevTools → Console)
✅ **EXPECTED**: Only info messages (Vite, React DevTools recommendations)
❌ **ERRORS TO CATCH**:
- `ReferenceError: X is not defined`
- `TypeError: Cannot read property 'X' of undefined`
- `Uncaught Error` or `Unhandled Promise Rejection`
- CSP violations
- CORS errors

### Network (Chrome DevTools → Network)
✅ **EXPECTED**: All requests return 200 or appropriate status codes
❌ **ERRORS TO CATCH**:
- 404 Not Found (missing API endpoints or assets)
- 500 Internal Server Error
- Mixed content warnings (HTTP resources on HTTPS page)
- Failed API calls

---

## Test Results Template

For each test session, document:

```markdown
## Test Session: [ROLE NAME]
**Date**: YYYY-MM-DD
**Tester**: [Your Name]
**Environment**: [Production/Staging]

### Routes Tested
- [✅/❌] /route/path - [Notes]
- [✅/❌] /route/path - [Notes]

### Console Errors
- [None / List errors found]

### Network Errors
- [None / List errors found]

### Functional Issues
- [None / List issues found]

### Offline Testing
- [✅/❌] Offline save working
- [✅/❌] Sync successful
- [✅/❌] Conflict resolution

### Overall Assessment
[PASS / FAIL] - [Summary]
```

---

## Expected Success Criteria

✅ All routes load without 404 errors
✅ No JavaScript console errors
✅ Role-based access control working (can't access unauthorized routes)
✅ Offline functionality working for attendance and grades
✅ Payment flows complete end-to-end
✅ Data isolation verified (can only see own tenant data)
✅ Mobile responsive on small screens
✅ PWA install and offline mode functional

---

## Next Steps After Testing

1. **Document ALL findings** in GitHub issues or bug tracker
2. **Prioritize issues** by severity (critical → high → medium → low)
3. **Fix critical blockers** before production launch
4. **Re-test after fixes** to verify resolution
5. **Performance test** with realistic data volumes
6. **Security audit** (penetration testing)
7. **User acceptance testing** with real teachers/admin

---

**Test Execution Ownership**: [Assign to QA team or specific person]
**Target Completion Date**: [Set deadline]
**Approver**: [Who signs off on test completion]

---

**End of Testing Guide**

