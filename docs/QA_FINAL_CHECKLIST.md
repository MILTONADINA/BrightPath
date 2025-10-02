# QA Final Checklist — SchoolHub

## 1. Principal Onboarding — Path A (Account-First)

### Test Case 1.1: Happy Path
**Steps**:
1. Navigate to `/auth/signup/principal`
2. Fill form:
   - Full Name: "John Kamau"
   - Email: "john.kamau@nairobiacademy.ac.ke"
   - Password: "SecurePass123!"
   - School Name: "Nairobi Academy"
   - Country: Kenya
   - Institution Level: Secondary
3. Click "Create Account"
4. Check email inbox for verification link
5. Click verification link
6. Redirected to plan selection
7. Select "Silver Plan"
8. Fill billing details
9. Complete M-Pesa payment
10. Complete setup wizard (academic year, grading, staff invites)
11. Land on dashboard

**Expected**:
- ✅ Email verification required before plan selection
- ✅ Currency shows KES (from Kenya preset)
- ✅ Grading scale pre-filled with KCSE bands (A-E, 12-point)
- ✅ Academic year defaults to current (2025) with 3 terms
- ✅ Phone mask enforces +254XXXXXXXXX format
- ✅ M-Pesa payment triggers STK push
- ✅ Plan instance created with snapshot
- ✅ Dashboard accessible after complete flow

### Test Case 1.2: Email Verification Abandonment
**Steps**:
1. Start signup (as above)
2. Do not verify email
3. Close browser
4. Wait 24 hours
5. Check email for reminder

**Expected**:
- ✅ "Complete your SchoolHub setup" email sent after 24h
- ✅ Link in email resumes flow at verification step
- ✅ Session restored (school name, country remembered)

### Test Case 1.3: Payment Failure
**Steps**:
1. Complete signup → email verification → plan selection
2. Initiate M-Pesa payment
3. Cancel M-Pesa prompt on phone
4. Return to app

**Expected**:
- ✅ "Payment timed out" error shown
- ✅ "Try again" button re-initiates payment
- ✅ Alternative payment methods visible (Bank Card, Bank Transfer)
- ✅ Can switch to Bank Card and complete

### Test Case 1.4: Form Validation
**Steps**:
1. Submit signup form with:
   - Email: "invalid-email"
   - Password: "short"
   - Phone: "123456"

**Expected**:
- ✅ Email error: "Email address must include @"
- ✅ Password error: "Password must be at least 10 characters"
- ✅ Password checklist shows missing requirements
- ✅ Phone error: "Phone number must start with 254 and have 12 digits"
- ✅ All errors appear inline below fields (red text, warning icon)

---

## 2. Principal Onboarding — Path B (Plan-First)

### Test Case 2.1: Happy Path
**Steps**:
1. Navigate to `/plans` (public)
2. Click "Get Started with Silver"
3. Fill signup form (email not yet verified)
4. Verify email
5. Redirected to billing (Silver plan pre-selected)
6. Complete payment
7. Complete setup wizard
8. Land on dashboard

**Expected**:
- ✅ Plan selection persists after auth
- ✅ Pricing identical to Path A
- ✅ Badge shows "You're signing up for: Silver Plan"
- ✅ All other behaviors same as Path A

### Test Case 2.2: Change Plan Before Payment
**Steps**:
1. Start Path B with Bronze
2. After email verification, click "Change Plan"
3. Select Gold instead
4. Complete payment

**Expected**:
- ✅ Can change plan before payment
- ✅ Billing summary updates to Gold pricing
- ✅ Plan instance created reflects Gold

---

## 3. Owner Console Access

### Test Case 3.1: Role Enforcement
**Steps**:
1. Log in as Principal (no OWNER role)
2. Navigate to `/owner`

**Expected**:
- ✅ 403 Forbidden or redirect to dashboard
- ✅ No navigation links to /owner visible

### Test Case 3.2: Owner Login
**Steps**:
1. Log in with OWNER role account
2. Navigate to `/owner`
3. View Organizations list

**Expected**:
- ✅ Owner Console loads
- ✅ Organizations table visible
- ✅ Can create new organization

### Test Case 3.3: TOTP Re-auth for Sensitive Actions
**Steps**:
1. In Owner Console, attempt to suspend an organization
2. Observe TOTP prompt
3. Enter TOTP code

**Expected**:
- ✅ TOTP prompt appears before suspension
- ✅ Invalid code rejected
- ✅ Valid code allows action
- ✅ Action logged in `owner_audit_log`

### Test Case 3.4: Failed Login Rate Limiting
**Steps**:
1. Attempt to access /owner with wrong password (5 times)

**Expected**:
- ✅ After 5 attempts, account locked for 15 minutes
- ✅ Alert sent to owner (email + Slack)
- ✅ Lockout message displayed

---

## 4. Email Verification & OTP

### Test Case 4.1: Email Verification Flow
**Steps**:
1. Sign up as Principal
2. Check email for verification link
3. Click link

**Expected**:
- ✅ Email received within 1 minute
- ✅ Link contains valid token
- ✅ Clicking link verifies account
- ✅ Redirected to next step (plan selection)

### Test Case 4.2: Resend Email with Cooldown
**Steps**:
1. During email verification gate, click "Resend email"
2. Wait 30 seconds
3. Click "Resend email" again

**Expected**:
- ✅ First click sends email, button disabled
- ✅ Countdown timer shows "You can resend in 30 seconds"
- ✅ Button re-enabled after 60 seconds
- ✅ Second click sends new email

### Test Case 4.3: Parent OTP (Email)
**Steps**:
1. Parent signs up with email
2. Request OTP
3. Check email for code
4. Enter code

**Expected**:
- ✅ OTP sent to email within 1 minute
- ✅ Code is 6 digits
- ✅ Valid for 15 minutes
- ✅ Correct code verifies parent
- ✅ Parent sees "waiting for linkage" shell until school links student

### Test Case 4.4: Parent OTP (SMS)
**Steps**:
1. Parent signs up with phone (+254712345678)
2. Request OTP via SMS
3. Check phone for code
4. Enter code

**Expected**:
- ✅ SMS delivered within 30 seconds
- ✅ Format: "Your SchoolHub verification code is: 123456. Valid for 15 minutes."
- ✅ Correct code verifies parent

### Test Case 4.5: OTP Throttling
**Steps**:
1. Request OTP 3 times with wrong codes

**Expected**:
- ✅ After 3 failed attempts, account locked for 15 minutes
- ✅ Error: "Too many failed attempts. Try again in 15 minutes."
- ✅ Logs do not expose OTP code

### Test Case 4.6: WhatsApp Template Approval
**Steps**:
1. In Owner Console, attempt to send WhatsApp notification
2. Template not approved

**Expected**:
- ✅ UI shows "Template requires approval"
- ✅ Link to WhatsApp Business Manager
- ✅ Cannot send until approved

---

## 5. RBAC & Account Existence

### Test Case 5.1: Staff Login (Invited)
**Steps**:
1. Principal invites teacher via email
2. Teacher receives invite
3. Teacher clicks link, creates account
4. Teacher logs in

**Expected**:
- ✅ Invite email received within 1 minute
- ✅ Link pre-fills email
- ✅ Teacher creates password
- ✅ Role assigned: Teacher
- ✅ Can access relevant pages (Attendance, Grades)

### Test Case 5.2: Staff Login (Not Invited)
**Steps**:
1. User attempts to sign up as Staff
2. Email not in invite list

**Expected**:
- ✅ Error: "Ask your Principal/Admin for an invite"
- ✅ No account created

### Test Case 5.3: Parent Login (Not Linked)
**Steps**:
1. Parent signs up, verifies OTP
2. No student linked yet by school

**Expected**:
- ✅ Parent sees shell dashboard
- ✅ Message: "Waiting for your school to link your account"
- ✅ No grades/fees visible

### Test Case 5.4: Student Login (PIN+DOB)
**Steps**:
1. School enables PIN+DOB login
2. Student enters admission number + DOB

**Expected**:
- ✅ If match found, student logs in
- ✅ If no match: "Ask your class teacher or ICT office"

### Test Case 5.5: Wrong Tab at Login
**Steps**:
1. Parent tries to log in on Staff tab

**Expected**:
- ✅ Error: "This account is for parents. Switch to the Parent tab."
- ✅ Does not leak account existence

---

## 6. Login/Signup Page UX

### Test Case 6.1: Tab Persistence
**Steps**:
1. Log in as Parent
2. Log out
3. Return to login page

**Expected**:
- ✅ Parent tab pre-selected (last used)

### Test Case 6.2: Password Visibility Toggle
**Steps**:
1. Enter password in Staff tab
2. Click "Show password" icon
3. Click again

**Expected**:
- ✅ Password visible when toggled
- ✅ Password hidden when toggled again
- ✅ Icon changes (eye → eye-slash)

### Test Case 6.3: Real-Time Validation
**Steps**:
1. Type email: "john@"
2. Tab out

**Expected**:
- ✅ Error appears inline: "Email address must include @"
- ✅ No page reload
- ✅ Error clears when corrected

### Test Case 6.4: Keyboard Navigation
**Steps**:
1. Tab through login form
2. Focus on each field and button

**Expected**:
- ✅ Tab order logical (Email → Password → Submit)
- ✅ Focus indicators visible (blue outline)
- ✅ Enter key submits form
- ✅ Screen reader announces labels

### Test Case 6.5: Form Helpers
**Steps**:
1. Hover over password field

**Expected**:
- ✅ Helper text visible: "Must be at least 10 characters with uppercase, lowercase, and numbers"
- ✅ Password checklist shows:
  - ❌ ≥10 characters
  - ❌ Uppercase letter
  - ❌ Lowercase letter
  - ❌ Number
- ✅ Checklist items turn green as requirements met

---

## 7. UI & Theme

### Test Case 7.1: Dark Mode Auto-Detect
**Steps**:
1. Set system theme to dark
2. Open SchoolHub for first time

**Expected**:
- ✅ App loads in dark mode
- ✅ All charts readable (contrast)
- ✅ Focus rings visible (WCAG AA)

### Test Case 7.2: Dark Mode Toggle
**Steps**:
1. Click theme toggle in header
2. Switch between light/dark

**Expected**:
- ✅ Theme changes instantly
- ✅ Preference persists (localStorage)
- ✅ All pages consistent (no light pages in dark mode)

### Test Case 7.3: Command Palette
**Steps**:
1. Press Cmd/Ctrl + K

**Expected**:
- ✅ Command palette opens
- ✅ Can search for pages/actions ("Add Student", "View Grades")
- ✅ Enter navigates to selected page
- ✅ Esc closes palette

### Test Case 7.4: Help FAB
**Steps**:
1. Click "Report a problem" FAB (bottom-right)
2. Fill form
3. Submit

**Expected**:
- ✅ Modal opens with form
- ✅ Route, role, tenant auto-attached
- ✅ Optional screenshot upload
- ✅ Submission creates ticket (visible in Owner Console)
- ✅ Ticket ID shown: "Your report #12345 has been submitted"

### Test Case 7.5: Locked Feature Pattern
**Steps**:
1. Log in as Principal on Bronze plan
2. Navigate to WhatsApp Notifications settings

**Expected**:
- ✅ Feature UI visible but dimmed
- ✅ Badge: "Requires Silver Plan" (lock icon)
- ✅ Hover shows: "Upgrade to Silver to enable WhatsApp notifications"
- ✅ "Upgrade to Silver" button visible
- ✅ Clicking button opens upgrade request dialog

---

## 8. Multi-School (Organization)

### Test Case 8.1: Consolidated Invoice
**Steps**:
1. Owner creates organization with 5 schools
2. Attach Silver plan to organization
3. Generate monthly invoice

**Expected**:
- ✅ One invoice for organization
- ✅ Line items show all 5 schools
- ✅ Multi-school discount applied (5% × 4 = 20% on seat component)
- ✅ Discount itemized on invoice

### Test Case 8.2: Org Admin Access
**Steps**:
1. Assign user as Org Admin
2. Log in as Org Admin
3. View schools under org

**Expected**:
- ✅ Can view all schools in org
- ✅ Cannot view schools in other orgs
- ✅ Can initiate plan changes (requires Owner approval)

### Test Case 8.3: SSO Inheritance
**Steps**:
1. Owner enables Google SSO at Org level
2. User in School A logs in with Google
3. User in School B logs in with Google

**Expected**:
- ✅ Both schools can use Google SSO
- ✅ RLS still school-scoped (School A user cannot see School B data)

---

## 9. Country Presets

### Test Case 9.1: Kenya Preset
**Steps**:
1. Select Kenya during signup
2. Observe defaults

**Expected**:
- ✅ Currency: KES
- ✅ Grading: A (80-100, 12 pts) → E (0-29, 1 pt)
- ✅ Academic year: Jan-Nov, 3 terms
- ✅ Phone mask: +254XXXXXXXXX
- ✅ Date format: DD/MM/YYYY

### Test Case 9.2: Nigeria Preset
**Steps**:
1. Select Nigeria during signup
2. Observe defaults

**Expected**:
- ✅ Currency: NGN (₦)
- ✅ Grading: A1 (75-100, 9 pts) → F9 (0-39, 1 pt)
- ✅ Academic year: Sep-Jul, 3 terms
- ✅ Phone mask: +234XXXXXXXXXX
- ✅ Education levels: Primary, JSS, SS

### Test Case 9.3: Edit Grading Scale
**Steps**:
1. Select Ghana
2. In setup wizard, edit grading scale
3. Change A1 to 85-100 (instead of 80-100)

**Expected**:
- ✅ Can edit pre-filled scale
- ✅ Changes saved
- ✅ Future assessments use custom scale

### Test Case 9.4: FX Conversion (Owner Analytics)
**Steps**:
1. Owner views revenue dashboard
2. Org A (Kenya, KES) and Org B (Nigeria, NGN) both have revenue

**Expected**:
- ✅ Revenue shown in each org's local currency
- ✅ Total MRR converts all to USD (or EUR) for comparison
- ✅ FX rates cached (24h)
- ✅ FX rates not stored in invoice records

---

## 10. Accessibility

### Test Case 10.1: Keyboard Navigation
**Steps**:
1. Use only keyboard to:
   - Navigate login form
   - Submit form
   - Navigate dashboard sidebar
   - Open "Add Student" dialog
   - Fill form
   - Submit

**Expected**:
- ✅ All actions possible without mouse
- ✅ Tab order logical
- ✅ Focus indicators visible
- ✅ No keyboard traps

### Test Case 10.2: Screen Reader
**Steps**:
1. Enable VoiceOver (Mac) or NVDA (Windows)
2. Navigate dashboard

**Expected**:
- ✅ All interactive elements announced
- ✅ ARIA labels present on icon-only buttons
- ✅ Form errors announced via aria-live
- ✅ Loading states announced

### Test Case 10.3: Contrast
**Steps**:
1. Use browser DevTools Accessibility panel
2. Check contrast ratios

**Expected**:
- ✅ Text: ≥4.5:1 (WCAG AA)
- ✅ Large text (≥18pt): ≥3:1
- ✅ UI components: ≥3:1
- ✅ Focus indicators: ≥3:1

### Test Case 10.4: Low Bandwidth
**Steps**:
1. Throttle network to "Slow 3G"
2. Navigate app

**Expected**:
- ✅ Text content loads first
- ✅ Images lazy-load
- ✅ Background sync queues actions
- ✅ Offline banner appears if disconnected

---

## 11. Real User Scenarios

### Test Case 11.1: Principal Cancels Mid-Cycle
**Steps**:
1. Principal requests cancellation (Bronze plan)
2. Owner approves "Cancel at renewal"
3. Check plan_instances record

**Expected**:
- ✅ `end_date` set to next renewal date
- ✅ Access continues until end_date
- ✅ Downgrade warnings shown: "You'll lose SMS alerts"
- ✅ Export tool available: "Download your data before [date]"

### Test Case 11.2: Finance Changes Plan
**Steps**:
1. Finance staff requests upgrade (Bronze → Silver)
2. Owner approves "Immediate with proration"
3. Check invoice

**Expected**:
- ✅ Proration line added: "Credit for unused Bronze days"
- ✅ New line: "Silver plan (prorated)"
- ✅ Receipt emailed to billing contact
- ✅ Dunning pauses after payment

### Test Case 11.3: HOD Reopens Grades
**Steps**:
1. HOD verifies grades
2. Teacher requests reopen
3. HOD approves
4. Teacher edits grades
5. HOD re-verifies

**Expected**:
- ✅ Audit trail shows: verified → reopened → edited → re-verified
- ✅ Verify/approve steps reset
- ✅ Parents not alerted until final release
- ✅ Comments required for reopening

### Test Case 11.4: Parent with Two Children (Different Schools)
**Steps**:
1. Parent links to Child A (School A) and Child B (School B)
2. Parent logs in
3. Parent switches between children

**Expected**:
- ✅ Switcher shows both children
- ✅ Selecting Child A shows School A data only
- ✅ Selecting Child B shows School B data only
- ✅ No cross-tenant data leakage

### Test Case 11.5: Teacher Transfers
**Steps**:
1. Owner deprovisions teacher from School A (tenant A)
2. Owner assigns teacher to School B (tenant B)
3. Check licenses

**Expected**:
- ✅ Role removed from School A
- ✅ Role added to School B
- ✅ License count updated (School A -1, School B +1)
- ✅ Audit log shows transfer

### Test Case 11.6: Owner Edits Template Price
**Steps**:
1. Owner edits Silver template: KES 35,000 → KES 40,000
2. Creates new version (v2)
3. Check existing Silver plan instances

**Expected**:
- ✅ Existing instances remain on v1 (KES 35,000)
- ✅ New signups get v2 (KES 40,000)
- ✅ Renewal offers v2; can decline and stay on v1

---

## 12. Edge Cases

### Test Case 12.1: Simultaneous Logins
**Steps**:
1. Log in as Principal on Device A
2. Log in as same Principal on Device B
3. Perform action on Device A

**Expected**:
- ✅ Both sessions valid
- ✅ Actions on both devices work
- ✅ Session management tracks active sessions

### Test Case 12.2: Expired Payment Link
**Steps**:
1. Start payment flow
2. Wait 1 hour (link expires)
3. Return and try to pay

**Expected**:
- ✅ Error: "Payment session expired. Please try again."
- ✅ Restart payment flow

### Test Case 12.3: Duplicate Email Signup
**Steps**:
1. Sign up with email: "john@example.com"
2. Attempt to sign up again with same email

**Expected**:
- ✅ Error: "This email is already registered. Try logging in."
- ✅ Link to login page

### Test Case 12.4: Browser Back Button During Onboarding
**Steps**:
1. Complete email verification
2. On plan selection, click browser back button

**Expected**:
- ✅ Redirected to plan selection (not verification gate)
- ✅ Progress preserved

### Test Case 12.5: Partial Data Import
**Steps**:
1. Import CSV with 1000 students
2. Row 500 has validation error

**Expected**:
- ✅ Import pauses at row 500
- ✅ Error shown: "Row 500: Invalid phone number"
- ✅ Option to skip row or fix and retry
- ✅ Successful rows already imported

---

## 13. Performance

### Test Case 13.1: Large School (5000 students)
**Steps**:
1. Load Students page
2. Search for student
3. Export student list

**Expected**:
- ✅ Page loads in <3s
- ✅ Search returns results in <1s
- ✅ Export generates CSV in <10s (background job)

### Test Case 13.2: Concurrent Users
**Steps**:
1. Simulate 100 concurrent logins
2. All users load dashboards simultaneously

**Expected**:
- ✅ No timeouts
- ✅ Response times <5s (P95)
- ✅ No database connection pool exhaustion

---

## 14. Security

### Test Case 14.1: SQL Injection
**Steps**:
1. In search field, enter: `' OR '1'='1`

**Expected**:
- ✅ No SQL injection (parameterized queries)
- ✅ Search treats input as literal string

### Test Case 14.2: XSS
**Steps**:
1. In student name field, enter: `<script>alert('XSS')</script>`

**Expected**:
- ✅ Script not executed
- ✅ Name displayed as text (escaped)

### Test Case 14.3: CSRF
**Steps**:
1. Malicious site attempts to submit form to SchoolHub

**Expected**:
- ✅ CSRF token required
- ✅ Request rejected without valid token

### Test Case 14.4: RLS Policy Test
**Steps**:
1. Log in as Principal A (Tenant A)
2. Attempt to access Tenant B's data via API

**Expected**:
- ✅ No data returned (RLS enforces tenant isolation)
- ✅ Logs show unauthorized access attempt

---

## Acceptance Summary

- ✅ All 14 categories tested
- ✅ No critical bugs (P0/P1) in production
- ✅ Accessibility: WCAG 2.1 AA compliant
- ✅ Performance: <5s P95 response times
- ✅ Security: SQL injection, XSS, CSRF, RLS verified
- ✅ Owner Console: TOTP, rate limiting, audit logs functional
- ✅ Multi-school: Consolidated billing, discount correct
- ✅ Country presets: All 10 countries tested
- ✅ Onboarding: Both paths (A & B) functional
- ✅ Email/OTP: Deliverability, throttling, resend functional
