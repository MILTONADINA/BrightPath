# Manual Signup & Testing Guide

## Browser Automation Limitation

The signup page uses clickable cards that are not accessible via the browser automation tool's accessibility snapshot. Manual interaction is required for signup.

## Manual Signup Process

### Step 1: Create Principal Account (Standalone School)

1. **Navigate to**: `https://bright-path-ten.vercel.app/school-admin/signup`

2. **Click "Standalone School" card** (the card with building icon)

3. **Fill in the form**:
   - **First Name**: `Test`
   - **Last Name**: `Principal`
   - **Email**: `principal.test@brightpath.test` (or use a unique email)
   - **Password**: `TestPassword123!` (min 8 characters)
   - **Confirm Password**: `TestPassword123!`
   - **School Name**: `Test Academy`

4. **Click "Create Account"**

5. **Complete onboarding** (if prompted):
   - Follow the setup wizard
   - Configure school details
   - Set up academic structure (optional)

6. **Verify**:
   - You should be redirected to the Principal dashboard
   - No console errors
   - Navigation menu works

---

### Step 2: Create Staff Accounts (Teacher, Finance Officer)

**From Principal Dashboard:**

1. **Navigate to**: Staff Management (or similar menu item)

2. **Click "Invite Staff Member"** (or "Add Staff")

3. **Fill in invitation form**:
   - **Email**: `teacher.test@brightpath.test` (for teacher)
   - **Role**: Select "Teacher"
   - **Email**: `finance.test@brightpath.test` (for finance officer)
   - **Role**: Select "Finance Officer"

4. **Send invitations**

5. **Staff members receive emails**:
   - Click invitation link
   - Set password
   - Complete profile

---

### Step 3: Create Student & Parent Accounts

**From Principal Dashboard:**

1. **Navigate to**: Student Management

2. **Click "Add Student"** (or "Enroll Student")

3. **Fill in student form**:
   - **First Name**: `Test`
   - **Last Name**: `Student`
   - **Email**: `student.test@brightpath.test`
   - **Admission Number**: `TEST001`
   - **Class**: Select a class
   - **Parent Email**: `parent.test@brightpath.test`

4. **Save student**

5. **Parent receives invitation**:
   - Click invitation link
   - Set password
   - Complete profile

6. **Student can log in** with provided credentials

---

## Testing Checklist

### ✅ Principal Dashboard
- [ ] Dashboard loads with metrics
- [ ] Navigation menu works
- [ ] Can view students list
- [ ] Can view staff list
- [ ] Can invite staff
- [ ] Can add students
- [ ] Can create invoices
- [ ] Can view reports
- [ ] No console errors

### ✅ Teacher Dashboard
- [ ] Dashboard loads
- [ ] Can view assigned classes
- [ ] Can mark attendance
- [ ] Can enter grades
- [ ] Can send messages to parents
- [ ] Can view student list
- [ ] No console errors

### ✅ Finance Dashboard
- [ ] Dashboard loads
- [ ] Can create invoices
- [ ] Can record payments
- [ ] Can view payment history
- [ ] Can generate receipts
- [ ] Can view financial reports
- [ ] No console errors

### ✅ Parent Dashboard
- [ ] Dashboard loads
- [ ] Can view child's information
- [ ] Can view child's grades
- [ ] Can view child's attendance
- [ ] Can pay fees
- [ ] Can send messages to school
- [ ] No console errors

### ✅ Student Dashboard
- [ ] Dashboard loads
- [ ] Can view own grades
- [ ] Can view own attendance
- [ ] Can view timetable
- [ ] Cannot access other students' data
- [ ] No console errors

---

## Test Account Credentials

### Principal
- **Email**: `principal.test@brightpath.test`
- **Password**: `TestPassword123!`
- **Role**: Principal
- **School**: Test Academy

### Teacher
- **Email**: `teacher.test@brightpath.test`
- **Password**: `TestPassword123!`
- **Role**: Teacher

### Finance Officer
- **Email**: `finance.test@brightpath.test`
- **Password**: `TestPassword123!`
- **Role**: Finance Officer

### Parent
- **Email**: `parent.test@brightpath.test`
- **Password**: `TestPassword123!`
- **Role**: Parent

### Student
- **Email**: `student.test@brightpath.test`
- **Password**: `TestPassword123!`
- **Role**: Student

---

## Notes

- Use `.test` domain for test emails to avoid conflicts
- Passwords must meet security requirements (min 8 characters)
- Email verification may be disabled in test environment
- Test accounts can be cleaned up using the `CleanupTestUsers` component (visible in dev mode)

---

## Code Enhancement (For Future)

I've added URL parameter support to the signup component:

```typescript
// Navigate directly to form:
// ?type=standalone or ?type=group
```

This will allow direct navigation to the signup form once deployed, making automation easier.

