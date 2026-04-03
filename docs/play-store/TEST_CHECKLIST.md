# Play Store Pre-Submission Test Checklist

> Run through every item on a **release build** installed on a real device (not emulator)
> before uploading to Google Play. Mark each item pass/fail.
>
> Target device: Samsung Galaxy A03 or similar budget Android (2 GB RAM, Android 11+)
> Network: test on both Wi-Fi and 3G/4G, plus airplane mode for offline tests.

---

## General App Health

- [ ] App installs without errors
- [ ] App launches within 3 seconds on target device
- [ ] No debug banner or performance overlay visible
- [ ] App icon and name ("BrightPath") display correctly in launcher
- [ ] Splash screen displays correctly
- [ ] No crashes during any test flow (check Sentry dashboard)
- [ ] Memory usage stays under 150 MB during normal use
- [ ] App handles back button correctly (no unexpected exits)
- [ ] App handles screen rotation (or locks to portrait cleanly)
- [ ] App recovers correctly after being backgrounded and resumed

---

## Authentication

- [ ] Login screen displays correctly
- [ ] Can log in with valid credentials
- [ ] Invalid credentials show appropriate error message
- [ ] Password field is obscured
- [ ] Session persists after app restart (no re-login required)
- [ ] Logout works and clears session
- [ ] Forced update check triggers on launch (if version is outdated)

---

## Admin Journey: Onboarding -> Dashboard -> Reports

- [ ] Can complete school setup wizard (name, country, term dates, fee structure)
- [ ] Dashboard loads with attendance stats, fee collection summary, alerts
- [ ] Dashboard data refreshes on pull-to-refresh
- [ ] Can navigate to student management and view student list
- [ ] Can add a new student
- [ ] Can navigate to staff management and view staff list
- [ ] Can add a new staff member
- [ ] Can generate and view an attendance report
- [ ] Can generate and view a financial report
- [ ] Can export a report to PDF
- [ ] Can configure school settings (term dates, grading scale)
- [ ] Role-based access: admin cannot access owner-only features

---

## Teacher Journey: Attendance -> Grades -> Offline

### Attendance
- [ ] Can select a class from the class list
- [ ] Student list loads for the selected class
- [ ] Can mark individual students present/absent with a single tap
- [ ] Attendance status toggles are visually clear (green/red or similar)
- [ ] Can submit attendance for the class
- [ ] Attendance saves correctly (verify by navigating away and back)
- [ ] Attendance submission shows confirmation feedback

### Grades
- [ ] Can navigate to grade entry screen
- [ ] Can select subject and assessment type
- [ ] Student list loads with grade input fields
- [ ] Can enter numeric grades for each student
- [ ] Grades save correctly on submission
- [ ] Average/ranking calculations display correctly
- [ ] Can view previously entered grades

### Offline Mode
- [ ] Enable airplane mode on the device
- [ ] Can still navigate the app (cached screens load)
- [ ] Can mark attendance while offline
- [ ] Can enter grades while offline
- [ ] Offline indicator banner is visible
- [ ] Disable airplane mode
- [ ] Data syncs automatically when connectivity returns
- [ ] Sync status indicator shows progress
- [ ] Synced data matches what was entered offline (no data loss)
- [ ] No duplicate records created during sync

---

## Parent Journey: Fees -> M-Pesa -> Receipt

### Fee Viewing
- [ ] Can view child's fee balance
- [ ] Fee breakdown shows correct items and amounts
- [ ] Outstanding balance is clearly highlighted
- [ ] Payment history shows previous payments

### Payment (M-Pesa / Mobile Money)
- [ ] Payment button is visible and tappable
- [ ] Can select payment method (M-Pesa, Airtel Money, MTN, card)
- [ ] M-Pesa payment flow initiates correctly (STK push or redirect)
- [ ] Payment confirmation screen displays after successful payment
- [ ] Fee balance updates after payment
- [ ] Payment appears in payment history

### Receipt
- [ ] Digital receipt displays after payment
- [ ] Receipt contains: amount, date, reference number, school name
- [ ] Can share or download receipt

### Notifications
- [ ] Push notifications are received (test with a backend-triggered notification)
- [ ] Tapping a notification opens the relevant screen in the app
- [ ] Notification permission prompt appears on first launch (Android 13+)

---

## Owner Journey: Multi-School Dashboard

- [ ] Can view all schools in the organization
- [ ] Per-school summary cards show key metrics (students, staff, fee collection)
- [ ] Analytics/stats aggregate correctly across schools
- [ ] Can tap into an individual school to see detailed dashboard
- [ ] Can switch between schools without logging out
- [ ] Owner-only features are accessible (that admins/teachers cannot see)
- [ ] Financial overview across all schools displays correctly

---

## Performance and Edge Cases

- [ ] App works on 3G connection (may be slower, but no timeouts on core flows)
- [ ] Large class list (50+ students) scrolls smoothly
- [ ] Long text (student names, school names) does not overflow or get clipped
- [ ] Empty states display correctly (no students, no grades yet, no payments)
- [ ] Error states display user-friendly messages (not raw error codes)
- [ ] Network error during submission shows retry option
- [ ] App does not drain battery excessively (check after 30 min active use)

---

## Security

- [ ] Cannot access another tenant's data
- [ ] API calls use HTTPS (no cleartext in production)
- [ ] Sensitive data (passwords, tokens) not visible in app logs
- [ ] Screen content is hidden in app switcher (secure flag)
- [ ] Certificate pinning rejects invalid certificates (if testable)

---

## Sign-Off

| Journey | Tester | Date | Result |
|---------|--------|------|--------|
| Admin | | | Pass / Fail |
| Teacher | | | Pass / Fail |
| Parent | | | Pass / Fail |
| Owner | | | Pass / Fail |
| General | | | Pass / Fail |
| Security | | | Pass / Fail |

**Release approved:** [ ] Yes / [ ] No

**Notes:**

---
