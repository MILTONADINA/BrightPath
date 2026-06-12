# BrightPath — E2E Smoke Test Specification

**Version:** 1.0
**Last updated:** 2026-03-24
**Applies to:** Web Admin Portal (`bright-path-ten.vercel.app`), Flutter Native App, NestJS Backend API
**Purpose:** Manual regression smoke test covering all primary user journeys. Execute before every production release.

---

## How to Use This Document

- Work through each scenario in order — later scenarios depend on data created by earlier ones.
- Record Pass / Fail for each step.
- A single **Fail** anywhere in a scenario marks the entire scenario as **FAIL**.
- All scenarios must **PASS** before a release is cut.
- Where "admin" credentials are required, use the tenant admin account provisioned in `docs/qa/TEST_DATA.md`.
- Test user credentials and tenant IDs are stored in `docs/qa/TEST_DATA.md`.

### Test Environment

| Item | Value |
|------|-------|
| Portal URL | `https://bright-path-ten.vercel.app` (or `http://localhost:8080` for local) |
| API URL | `https://brightpath-backend-delta.vercel.app` (or `http://localhost:3000`) |
| Test tenant | `smoke-test-school` |
| Admin email | See `docs/qa/TEST_DATA.md` |
| Admin password | See `docs/qa/TEST_DATA.md` |
| Browser | Chrome 120+ (primary), Firefox 120+ (secondary) |
| Viewport (desktop) | 1440 × 900 |
| Viewport (mobile) | 360 × 800 |

---

## Scenario 1 — Authentication Flow

**Objective:** New user can sign up, verify their email, log in, and reach the dashboard.

### Preconditions
- A fresh email address not previously registered in the system.
- Email inbox accessible during the test.
- No active session cookies in the test browser (use Incognito / Private mode).

### Steps

| # | Action | Expected Result |
|---|--------|-----------------|
| 1 | Navigate to the portal root URL. | Marketing / landing page loads. No JS errors in console. |
| 2 | Click **Get Started** or **Sign Up**. | Redirects to `/signup` or `/new-signup`. Sign-up form renders. |
| 3 | Enter a valid email address and a password that meets the strength requirements (≥8 chars, 1 uppercase, 1 number, 1 symbol). | No inline validation error shown while typing. |
| 4 | Click **Create Account** (or equivalent submit button). | Spinner shows. Success message: "Check your email to verify your account." No error toast. |
| 5 | Open the inbox for the registered email. | A verification email from BrightPath arrives within 2 minutes. |
| 6 | Click the verification link in the email. | Browser opens the portal. Either an "Email verified" confirmation page or a redirect to `/onboarding` appears. |
| 7 | Navigate to the login page (`/auth` or `/login`). | Login form renders with Email and Password fields. |
| 8 | Enter the credentials from Step 3 and click **Sign In**. | Spinner shows briefly. Redirected to `/dashboard` or `/onboarding`. No error. |
| 9 | Confirm that the navbar or header shows the logged-in user's email or avatar. | User identity is displayed. |
| 10 | Click the user menu and select **Log Out**. | Session ends. Redirected to the login page. Attempting to navigate to `/dashboard` redirects back to login. |

### Pass Criteria
All 10 steps produce the expected result. The dashboard is accessible after login and inaccessible after logout.

---

## Scenario 2 — Organization Onboarding

**Objective:** A new school admin can complete the onboarding wizard to configure their organization.

### Preconditions
- A verified account that has NOT previously completed onboarding (fresh signup from Scenario 1, or a dedicated test account).
- Log in with that account before starting.

### Steps

| # | Action | Expected Result |
|---|--------|-----------------|
| 1 | After login, observe the redirect destination. | Redirected to `/onboarding` or a "Continue Setup" banner is displayed. |
| 2 | On the Organization Basics step: enter School Name (`Smoke Test Academy`), select Institution Type (`K-12 School`), and click **Next**. | Step is saved. Progress indicator advances to the next step. |
| 3 | On the Country & Currency step: select country (`Kenya`) and currency (`KES — Kenyan Shilling`). Click **Next**. | Country and currency saved. Next step loads. |
| 4 | On the Academic Structure step: enter Academic Year name (`2026`) and set start date to the first day of the current month, end date to 12 months later. Click **Next**. | Academic year record created. No validation errors. |
| 5 | On the Terms step: add two terms (`Term 1`, `Term 2`) with non-overlapping date ranges within the academic year. Click **Next**. | Both terms saved. No overlap validation error. |
| 6 | Skip optional integration steps (Payments, SMS, etc.) using **Skip** or **Do this later** if available. | Wizard advances without error. |
| 7 | Reach the final Success/Completion step. | "Setup complete" message shown. A **Go to Dashboard** button is present. |
| 8 | Click **Go to Dashboard**. | Dashboard loads with the school name visible. Onboarding banner is gone. |
| 9 | Navigate to **Settings → Organization**. | The school name, country, and currency set during onboarding are displayed correctly. |

### Pass Criteria
Onboarding completes without errors. Dashboard reflects the configured organization. No duplicate academic year records are created if the step is re-visited.

---

## Scenario 3 — Student Management

**Objective:** Admin can add a student, view the student in the list, edit their details, and find them via search.

### Preconditions
- Onboarding completed (Scenario 2 done).
- At least one class/grade level exists (create one manually via **Academic → Class Sections** if required — e.g., `Grade 1A`).
- Logged in as tenant admin.

### Steps

| # | Action | Expected Result |
|---|--------|-----------------|
| 1 | Navigate to **Students** from the sidebar. | Students list page loads. Empty state or existing students shown. |
| 2 | Click **Add Student**. | "Add Student" dialog or form opens. |
| 3 | Fill in: First Name (`Alice`), Last Name (`Smoke`), Date of Birth (any past date), Gender (`Female`), and assign to class (`Grade 1A`). | Fields accept input without validation errors. |
| 4 | Click **Save** / **Add**. | Dialog closes. Toast: "Student added successfully." Alice Smoke appears in the students table. |
| 5 | Click on Alice Smoke's name or the row. | Student detail page or dialog opens showing the entered details. |
| 6 | Click **Edit**. | Edit form opens pre-populated with Alice's data. |
| 7 | Change the Last Name to `Smoketest` and click **Save**. | Toast: "Student updated." The student's name in the list and detail view reads "Alice Smoketest". |
| 8 | Return to the Students list. In the search box, type `Alice`. | The list filters in real time (or on submit) to show only Alice Smoketest. Other students (if any) are hidden. |
| 9 | Clear the search box. | Full student list re-appears. |
| 10 | In the search box, type a string that matches no student (e.g., `zzznotastudent`). | Empty state is shown. No JavaScript errors. |

### Pass Criteria
Student is created, updated, and searchable. No duplicate records are created on re-save.

---

## Scenario 4 — Attendance

**Objective:** Teacher (or admin) can open an attendance session, mark students, save, and verify the saved data in reports.

### Preconditions
- At least one student exists in at least one class (Alice Smoketest in Grade 1A from Scenario 3).
- Logged in as tenant admin or a staff account with attendance permissions.

### Steps

| # | Action | Expected Result |
|---|--------|-----------------|
| 1 | Navigate to **Attendance** from the sidebar. | Attendance page loads. |
| 2 | Click **Create Session** or **Mark Attendance**. | Session creation dialog opens. |
| 3 | Select class (`Grade 1A`), set the date to today, and set session type to `Morning`. Click **Create** / **Start**. | Session is created. The attendance marking interface shows the class roster with Alice Smoketest listed. |
| 4 | Mark Alice Smoketest as **Present**. | The row updates visually (green checkmark, "Present" label, or equivalent). |
| 5 | Click **Save Attendance** / **Submit**. | Toast: "Attendance saved." No error. |
| 6 | Navigate to **Attendance → Reports** or **Attendance → Sessions**. | The session just created appears in the list with the correct date and class. |
| 7 | Click on the session to view details. | Detail view shows Alice Smoketest with status **Present**. |
| 8 | Navigate back and create a second session for the same class and date with session type `Afternoon`. Mark Alice as **Absent** with reason `Sick`. Save. | Session saved. Afternoon session appears in the list. |
| 9 | Open the Attendance Reports tab. Filter by class (`Grade 1A`) and date range covering today. | Report shows Alice Smoketest: 1 Present (Morning), 1 Absent (Afternoon). Absence count is correct. |

### Pass Criteria
Both sessions are saved and retrievable. The attendance report accurately reflects the marked statuses. Marking the same session twice does not create duplicate records.

---

## Scenario 5 — Grades

**Objective:** Teacher creates an assessment, enters grades for a student, views the grade card, and generates a report card.

### Preconditions
- Student Alice Smoketest exists in Grade 1A.
- At least one subject is configured for the class (e.g., `Mathematics`).
- An academic term is active (Term 1 from Scenario 2).
- Logged in as admin or teacher with grade entry permissions.

### Steps

| # | Action | Expected Result |
|---|--------|-----------------|
| 1 | Navigate to **Grades** from the sidebar. | Grades page loads. |
| 2 | Click **Create Assessment**. | Assessment creation dialog opens. |
| 3 | Fill in: Name (`Mid-Term Exam`), Subject (`Mathematics`), Class (`Grade 1A`), Term (`Term 1`), Max Score (`100`). Click **Save**. | Assessment created. Appears in assessments list. |
| 4 | Click on the assessment or **Enter Grades**. | Grade entry interface shows Grade 1A roster with Alice Smoketest listed. |
| 5 | Enter score `85` for Alice Smoketest. Click **Save Grades**. | Toast: "Grades saved." No error. |
| 6 | Navigate to **Students → Alice Smoketest → Grades** (or equivalent). | Alice's grade card shows Mathematics, Mid-Term Exam: 85/100. |
| 7 | Navigate to **Reports → Report Cards**. Select class `Grade 1A`, term `Term 1`. Click **Generate**. | Report card generation completes. A preview or download is presented. |
| 8 | Open/download the report card. | Report card contains Alice Smoketest's name, Mathematics score (85), and term (Term 1). No blank fields for entered data. |
| 9 | Enter a score of `150` (exceeds max) for a student. | Inline validation error shown: score cannot exceed max (100). Form cannot be submitted. |

### Pass Criteria
Grades are saved and visible on the student's grade card. Report card generation produces a document with correct data. Out-of-range scores are rejected.

---

## Scenario 6 — Fees and Payments

**Objective:** Admin creates a fee structure, generates an invoice for a student, records a payment, and verifies the outstanding balance updates.

### Preconditions
- Student Alice Smoketest exists.
- Onboarding complete with KES currency set.
- Logged in as admin with finance permissions.

### Steps

| # | Action | Expected Result |
|---|--------|-----------------|
| 1 | Navigate to **Finance** or **Fees** from the sidebar. | Finance / Fees page loads with tabs for Fee Structures, Invoices, Payments. |
| 2 | Go to the **Fee Structures** tab. Click **Create Fee Structure**. | Fee structure form opens. |
| 3 | Fill in: Name (`Term 1 Tuition`), Amount (`15000`), Currency (`KES`), Academic Year (`2026`), Term (`Term 1`). Click **Save**. | Fee structure created. Appears in the fee structures list. |
| 4 | Go to the **Invoices** tab. Click **Create Invoice**. | Invoice creation form opens. |
| 5 | Select Student (`Alice Smoketest`), Fee Structure (`Term 1 Tuition`). The amount field should auto-populate to `15000 KES`. Click **Generate Invoice**. | Invoice created with status `Unpaid`. Appears in invoices list. |
| 6 | Click on the invoice to open the detail view. | Invoice detail shows: Alice Smoketest, KES 15,000.00, status: Unpaid, balance due: KES 15,000.00. |
| 7 | Click **Record Payment**. | Record payment dialog opens. |
| 8 | Enter: Amount (`10000`), Payment Method (`Cash`), Payment Date (today), Reference (`RCP-001`). Click **Save**. | Toast: "Payment recorded." Invoice detail updates: amount paid KES 10,000.00, balance due KES 5,000.00, status `Partially Paid`. |
| 9 | Record a second payment: Amount (`5000`), Method (`Cash`), Reference (`RCP-002`). | Invoice status changes to `Paid`. Balance due is KES 0.00. |
| 10 | Navigate to **Finance → Payments**. | Both payments (RCP-001, RCP-002) appear in the payments list. Total for Alice = KES 15,000. |
| 11 | Attempt to record a payment with Amount = `0`. | Validation error: amount must be greater than zero. Form cannot be submitted. |

### Pass Criteria
Invoice is created with correct amount. Payments reduce the outstanding balance correctly. Invoice status transitions from Unpaid → Partially Paid → Paid. Zero-amount payment is rejected.

---

## Scenario 7 — Communication

**Objective:** Admin composes a message, selects recipients, sends it, and verifies delivery status.

### Preconditions
- At least one staff member or parent exists in the system with a valid email address.
- Logged in as admin with communication permissions.
- Email sandbox mode may be enabled in Settings; check `docs/qa/TEST_DATA.md` for test recipient addresses.

### Steps

| # | Action | Expected Result |
|---|--------|-----------------|
| 1 | Navigate to **Communication** from the sidebar. | Communication page loads. |
| 2 | Click **Compose Message** or **New Announcement**. | Message composer opens. |
| 3 | Enter Subject: `Smoke Test Announcement`, Body: `This is a smoke test message. Please ignore.` | Fields accept input. Character count (if shown) updates. |
| 4 | In the Recipients section, select audience type `All Staff`. | Recipient count updates to show the number of staff members. |
| 5 | Select delivery channel: `Email`. | Email channel is checked. |
| 6 | Click **Send** / **Schedule → Send Now**. | Spinner shows. Toast: "Message sent" or "Message queued for delivery." No error. |
| 7 | Navigate to the **Sent Messages** list or **Communication History**. | The message `Smoke Test Announcement` appears with status `Sent` or `Delivered`. |
| 8 | Click on the sent message to view details. | Detail view shows: subject, body, recipient count, delivery channel, timestamp. Delivery status per recipient visible if applicable. |
| 9 | Attempt to send a message with an empty subject. | Validation error: subject is required. Form cannot be submitted. |
| 10 | Attempt to send a message with no recipients selected. | Validation error: at least one recipient is required. Form cannot be submitted. |

### Pass Criteria
Message is sent without error. Sent message is visible in history with correct metadata. Empty subject and no-recipient cases are blocked by validation.

---

## Scenario 8 — Timetable

**Objective:** Admin creates timetable slots, assigns a teacher, views the timetable, and confirms conflict detection works.

### Preconditions
- At least one class (`Grade 1A`) and one subject (`Mathematics`) exist.
- At least one staff member exists who can be assigned as a teacher.
- Logged in as admin with timetable permissions.

### Steps

| # | Action | Expected Result |
|---|--------|-----------------|
| 1 | Navigate to **Timetable** from the sidebar. | Timetable management page loads. |
| 2 | Go to the **Manage Slots** tab. Click **Add Slot**. | Slot creation dialog opens. |
| 3 | Fill in: Day (`Monday`), Start Time (`08:00`), End Time (`09:00`), Subject (`Mathematics`), Class (`Grade 1A`), Teacher (select any staff member). Click **Save**. | Slot created. Appears in the slots list. |
| 4 | Go to the **Class Timetable** tab. Select class `Grade 1A`. | Timetable grid shows Monday 08:00–09:00 populated with `Mathematics`. |
| 5 | Go to the **Teacher Timetable** tab. Select the assigned teacher. | That slot (Monday 08:00–09:00, Grade 1A, Mathematics) appears in the teacher's timetable. |
| 6 | Attempt to add a second slot for the same teacher on `Monday`, `08:30`–`09:30` (overlaps with existing slot). | Conflict detected. Either an inline warning is shown before saving, or the save is rejected with a conflict error. The duplicate slot is NOT created. |
| 7 | Add a non-conflicting slot: Day (`Tuesday`), Start Time (`10:00`), End Time (`11:00`), same class and teacher. Click **Save**. | Slot created without error. Both Monday and Tuesday slots are visible on the class timetable. |
| 8 | Click **Generate Timetable** (if the auto-generator feature is present). | Generator runs. Either a proposed timetable is shown for review, or a message indicates there is insufficient data for generation. No unhandled error is thrown. |

### Pass Criteria
Slots are created and visible on both class and teacher timetable views. Overlapping slots for the same teacher are blocked. Non-conflicting slots are accepted.

---

## Scenario 9 — Multi-Tenant Data Isolation

**Objective:** Data entered under one tenant is not visible when logged in as a different tenant.

### Preconditions
- Two separate tenant accounts exist: `Tenant A` (the smoke-test school from Scenarios 1–8) and `Tenant B` (a second test organization with its own admin).
- Both tenant admin credentials are available in `docs/qa/TEST_DATA.md`.
- Use two separate browsers or Incognito windows to hold sessions simultaneously if needed.

### Steps

| # | Action | Expected Result |
|---|--------|-----------------|
| 1 | In Browser A: log in as Tenant A admin. Navigate to **Students**. | Alice Smoketest (created in Scenario 3) is visible. Note any other students in the list. |
| 2 | In Browser B: log in as Tenant B admin. Navigate to **Students**. | Alice Smoketest is NOT visible. The list shows only Tenant B's students (or is empty). |
| 3 | In Browser B: navigate to **Finance → Invoices**. | No invoices from Tenant A are visible. |
| 4 | In Browser B: navigate to **Communication → Sent Messages**. | The `Smoke Test Announcement` from Scenario 7 is NOT visible. |
| 5 | In Browser B: navigate to **Timetable**. | No timetable slots from Tenant A are visible. |
| 6 | In Browser A: note the UUID of any student record (visible in the URL when opening the student detail, e.g., `/students/abc-123`). Copy that UUID. | UUID noted. |
| 7 | In Browser B: manually navigate to that same URL (`/students/<tenant-A-uuid>`). | Either a 404 page is displayed, or a "Not found / Access denied" message. Tenant A's student data is NOT rendered. |
| 8 | In Browser B: attempt a direct API call: `GET /api/students/<tenant-A-uuid>` using Tenant B's auth token (use browser DevTools Network tab or curl). | API returns HTTP 403 or 404. Response body does not contain Tenant A student data. |

### Pass Criteria
No Tenant A data is accessible from Tenant B's session, either via the UI or direct API calls. The API enforces tenant isolation at the data layer.

---

## Scenario 10 — Offline Mode (Flutter Native App)

**Objective:** The Flutter app allows attendance marking while offline and syncs correctly when connectivity is restored.

### Preconditions
- Flutter app is installed on a physical Android device or iOS device (or simulator).
- The app is logged in as the Tenant A teacher or admin account.
- At least one active attendance session can be created for Grade 1A.
- The device currently has network connectivity.

### Steps

| # | Action | Expected Result |
|---|--------|-----------------|
| 1 | Open the Flutter app on the test device. Verify it is connected (attendance data loads, no offline banner). | App loads data normally. No offline indicator visible. |
| 2 | Navigate to **Attendance**. Note the current list of sessions or create a new one for today (Grade 1A, Morning) while online. Save it. | Session is created and synced to the server. Confirm via the Portal (Browser A) that the session exists. |
| 3 | Enable **Airplane Mode** on the device (or disable Wi-Fi/mobile data). | App displays an offline indicator (banner, icon, or status bar change). |
| 4 | In the app, open the attendance session for Grade 1A, Morning. | Session is still accessible — data was cached locally (SQLite / IndexedDB). No crash or blank screen. |
| 5 | Mark Alice Smoketest as **Present**. Tap **Save**. | The save succeeds locally. A sync-pending indicator (e.g., clock icon, "Waiting to sync" badge) may appear. No error message. |
| 6 | Attempt to load data that would require a fresh API call (e.g., navigate to a different section not previously cached). | The app shows a graceful offline state (cached data or "offline — limited data available" message). The app does NOT crash. |
| 7 | Re-enable network connectivity (disable Airplane Mode). | Offline indicator disappears or changes to a "Syncing..." state. |
| 8 | Wait up to 30 seconds for background sync to complete. The sync indicator should clear. | Sync-pending indicator is gone. |
| 9 | In Browser A (Portal), navigate to **Attendance → Sessions → Grade 1A Morning** for today. | Alice Smoketest is marked **Present**. The offline-entered data has been synced to the server. |
| 10 | In the app, navigate away and back to the attendance session. | The session still shows Alice as Present (no data loss or duplication). |

### Pass Criteria
Attendance marked offline is successfully synced to the server upon reconnection. The app remains functional and crash-free while offline. No duplicate records are created by the sync.

---

## Scenario 11 — Mobile Responsive Layout (360 px Viewport)

**Objective:** All primary pages of the web portal render correctly on a 360 px wide viewport without horizontal scrolling.

### Preconditions
- Logged in as Tenant A admin on a desktop browser.
- Open browser DevTools and set the viewport to **360 × 800 px** (emulate Samsung Galaxy A03 or similar low-end Android).

### Steps

For each page listed below: navigate to the page, then verify that:
- No horizontal scrollbar appears at 360 px width.
- All primary actions (buttons, links) are visible and tappable (≥ 44 px touch target).
- Text is readable (no overflow or clipping).
- Tables either collapse to a card/list layout or allow horizontal scroll within the table container only (not the full page).
- Navigation is accessible (hamburger menu or bottom nav is functional).

| # | Page / Route | Pass Condition |
|---|-------------|----------------|
| 1 | Dashboard (`/dashboard`) | Stats cards stack vertically. Quick actions visible. No horizontal scroll. |
| 2 | Students list (`/students`) | Table collapses to card layout OR displays with internal scroll. Add Student button visible. |
| 3 | Student detail (click any student) | All fields visible. Edit button reachable. |
| 4 | Attendance (`/attendance`) | Session list visible. Create Session button accessible. |
| 5 | Grades (`/grades`) | Assessment list visible. Add Assessment button accessible. |
| 6 | Finance / Fees (`/fees` or `/finance`) | Fee Structures, Invoices tabs reachable. No tab label truncation that hides content. |
| 7 | Communication (`/communication`) | Compose button visible. Message list readable. |
| 8 | Timetable (`/timetable`) | Grid either scrolls internally or adapts to vertical layout. Day labels visible. |
| 9 | Settings (`/settings`) | Settings sections stack. Sidebar or tab navigation accessible. |
| 10 | Onboarding flow (e.g., `/onboarding`) | Each step form is usable. Next/Back buttons visible without scrolling to find them. |
| 11 | Login page (`/auth`) | Email and password fields, Sign In button all visible above the fold on 360 px. |

### Pass Criteria
All 11 pages render without page-level horizontal scroll at 360 px. All primary CTAs are reachable without requiring zoom or horizontal pan.

---

## Scenario 12 — API Contract (Backend Test Suite)

**Objective:** The NestJS backend test suite passes fully, confirming all 329 API contract tests are green.

### Preconditions
- Node.js 20+ and pnpm are installed.
- The backend is configured with a test database (see `backend/.env.test` or `docs/qa/TEST_DATA.md`).
- Run from the repository root.

### Steps

| # | Action | Expected Result |
|---|--------|-----------------|
| 1 | `cd /Users/milto/Projects/BrightPath && pnpm --filter backend test` | Test runner starts. |
| 2 | Observe the test output as it runs. | No individual test is skipped with `skip` or `xit` that was not previously skipped. |
| 3 | Wait for the suite to complete. | Output summary line reads: `Tests: 329 passed, 0 failed` (or current expected count as defined in `docs/qa/TEST_STRATEGY.md`). |
| 4 | Check that no test suite has a timeout error. | All suites complete within the configured timeout (default 30s per test). |
| 5 | Run with coverage: `pnpm --filter backend test -- --coverage` | Coverage report generated. Statement coverage ≥ 70% (project minimum). |
| 6 | Inspect any failing test. | There are no failing tests. If any test is failing, it is a blocker for the release. |

### Pass Criteria
All 329 tests pass (adjust count to current baseline). No tests are erroring due to import errors, missing mocks, or configuration issues. Coverage threshold is met.

---

## Summary Checklist

Use this checklist to track overall smoke test status for a release candidate.

| Scenario | Description | Result | Tester | Date |
|----------|-------------|--------|--------|------|
| 1 | Auth Flow | | | |
| 2 | Organization Onboarding | | | |
| 3 | Student Management | | | |
| 4 | Attendance | | | |
| 5 | Grades | | | |
| 6 | Fees and Payments | | | |
| 7 | Communication | | | |
| 8 | Timetable | | | |
| 9 | Multi-Tenant Data Isolation | | | |
| 10 | Offline Mode (Flutter) | | | |
| 11 | Mobile Responsive (360 px) | | | |
| 12 | API Contract (Backend Tests) | | | |

**Release decision:** All rows must show **PASS** before approving a production deployment.

---

## Known Limitations and Exclusions

| Item | Reason |
|------|--------|
| Payment gateway live transactions (M-Pesa, Stripe, Airtel, MTN) | Require live credentials; tested separately in a dedicated payment sandbox regression. |
| Push notification delivery | Platform-dependent (APNs, FCM); verified in native app release testing. |
| Email delivery end-to-end | Dependent on SendGrid / SMTP provider; verified via sandbox delivery logs. |
| Load and performance | Covered by `scripts/run-load-tests.sh` (k6 suite), not this manual smoke test. |
| Security penetration testing | Covered by `docs/architecture/specs/SECURITY_SPEC.md` and separate pentest schedule. |
| Flutter iOS-specific flows | Require a macOS machine with Xcode; tested on iOS build pipeline separately. |

---

## Related Documents

- `docs/qa/TEST_DATA.md` — test credentials and seed data
- `docs/qa/TEST_STRATEGY.md` — overall testing strategy and tooling
- `docs/qa/REGRESSION_CHECKLIST.md` — full regression checklist (superset of this smoke test)
- `docs/architecture/specs/SECURITY_SPEC.md` — security requirements
- `docs/architecture/specs/UX_SPEC.md` — UX and accessibility requirements
- `docs/architecture/PREFLIGHT_CHECKLIST.md` — quality gates for each release phase
