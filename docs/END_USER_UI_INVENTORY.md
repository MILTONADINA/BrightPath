# End User UI Inventory

## 1. Activation & Identity

### OTP Verification Screen
**Display:**
- Welcome message
- Phone/Email display (masked: +254****1234)
- OTP input (6-digit code field, auto-focus)
- Countdown timer (60s until resend)
- Rate limit indicator (if applicable)

**Fields:**
- OTP Code (6 digits, numeric, required)

**Validations:**
- Code format: exactly 6 digits
- Not expired (within 10 minutes)
- Matches stored hash
- Rate limit: max 5 attempts per hour

**Actions:**
- Verify Code
- Resend Code (enabled after 60s)
- Change Phone/Email (returns to entry)

**Error States:**
- Invalid code (with attempts remaining)
- Expired code
- Rate limited (with cooldown time)
- Network error (with retry)

**Success:**
- Redirect to Password/Passkey setup

---

### Password Setup Screen
**Display:**
- Password requirements list (checked off as met)
- Password strength indicator (weak/fair/strong)
- Show/Hide toggle

**Fields:**
- Password (password, required)
- Confirm Password (password, required)

**Validations:**
- Length: ≥8 characters
- Complexity: 1 uppercase, 1 lowercase, 1 number, 1 special char
- No common passwords (dictionary check)
- Passwords match

**Actions:**
- Set Password & Continue
- Use Passkey Instead (if browser supports)

**Error States:**
- Weak password
- Passwords don't match
- Common password detected

---

### Passkey Setup Screen (Alternative)
**Display:**
- Passkey explanation (simple, non-technical)
- Browser support indicator
- Fallback option

**Actions:**
- Set Up Passkey (triggers browser prompt)
- Use Password Instead

**Browser Prompts:**
- Fingerprint
- Face recognition
- Security key
- PIN

---

### MFA Setup Screen (If Required by Policy)
**Display:**
- Tenant MFA policy message
- Method selection

**Options:**
1. **TOTP (Authenticator App)**
   - QR code display
   - Manual key (for copy/paste)
   - Verification code input

2. **SMS**
   - Phone number confirmation
   - Send test code
   - Code input

3. **Email**
   - Email confirmation
   - Send test code
   - Code input

**Actions:**
- Verify & Enable
- Try Different Method
- Skip (if policy allows grace period)

**Validations:**
- TOTP: code matches
- SMS/Email: code matches, not expired

---

## 2. Profile Basics

### Name & Role Screen
**Display:**
- Progress indicator (Step 2 of 6)
- Skip option (for optional fields)

**Fields:**
- Full Name (text, 2-100 chars, required)
- Role (dropdown, auto-selected from invite, display-only or editable)
- Email (text, pre-filled from invite, display-only)
- Phone (text, optional, with country code picker)

**Validations:**
- Name: 2-100 characters, no numbers
- Phone: valid format for selected country code

**Actions:**
- Continue
- Save for Later

---

### Photo Upload Screen
**Display:**
- Avatar preview (circular)
- Upload button
- Skip option

**Fields:**
- Photo (image file, optional)

**Validations:**
- File type: JPG, PNG, WebP
- Max size: 2MB
- Min dimensions: 200x200px
- Aspect ratio: 1:1 (auto-crop offered)

**Actions:**
- Upload Photo
- Take Photo (if mobile)
- Skip

---

### Locale & Timezone Screen
**Display:**
- Auto-detected values (with "We detected..." message)
- Manual override option

**Fields:**
- Language (dropdown, required, default from browser)
- Timezone (dropdown, required, auto-detected, confirm/change)
- Date Format (preview: "14 Jan 2025" vs "Jan 14, 2025")
- Time Format (12-hour vs 24-hour)

**Validations:**
- Timezone: valid IANA timezone

**Actions:**
- Confirm & Continue
- Change Detection

---

## 3. Consent & Policies

### Policy Acceptance Screen
**Display:**
- List of policies (expandable)
- Checkbox for each required policy
- "I have read and agree" master checkbox
- Policy version numbers

**Policies:**
1. Terms of Service
2. Privacy Policy
3. Data Processing Agreement
4. Code of Conduct (if applicable to role)
5. Acceptable Use Policy

**Each Policy Display:**
- Title
- Version number
- Last updated date
- Expand/Collapse
- Full text (scrollable)

**Fields:**
- Checkbox per policy (required)
- Master checkbox (checks all)

**Validations:**
- All required policies must be accepted
- Cannot proceed without acceptance

**Actions:**
- Accept All & Continue
- Decline (shows "Cannot proceed" message + contact admin)

**Tracking:**
- Record: user_id, policy_name, policy_version, accepted_at, ip_address

---

## 4. Preferences

### Notification Preferences Screen
**Display:**
- Channel toggles
- Per-notification-type matrix (if detailed)
- Quiet hours configuration

**Notification Channels:**
- Email (toggle)
- SMS (toggle, only if phone provided)
- Push (toggle, if web push supported)
- WhatsApp (toggle, if enabled by org)
- In-App (always on, display-only)

**Notification Types:**
- Grades Posted
- Attendance Marked
- Fee Invoice Issued
- Payment Received
- Announcements
- Events & Reminders
- System Alerts

**Matrix:**
- Rows: Notification Types
- Columns: Channels
- Cells: Checkboxes (with defaults pre-checked)

**Quiet Hours:**
- Enable Quiet Hours (toggle)
- Start Time (time picker, default 22:00)
- End Time (time picker, default 07:00)
- Emergency Override (checkbox: receive urgent alerts anyway)

**Validations:**
- At least one channel enabled per critical notification
- Quiet hours: end > start (or next day)

**Actions:**
- Save Preferences
- Use Defaults (skips)

---

### Accessibility Preferences Screen
**Display:**
- Accessibility features list
- Preview toggle (shows effect in real-time)

**Options:**
- Reduced Motion (toggle, respects OS preference by default)
- High Contrast Mode (toggle)
- Large Text (toggle, +2 CSS size)
- Screen Reader Optimizations (toggle)
- Keyboard Shortcuts (toggle, shows cheat sheet)

**Actions:**
- Save Preferences
- Skip (uses defaults)

---

## 5. First-Run Tour

### Tour Start Screen
**Display:**
- Welcome message with user name
- Tour overview (3-5 steps, ~60 seconds)
- Skip option (prominent)

**Actions:**
- Start Tour
- Skip Tour

---

### Tour Tooltips (Contextual Overlays)
**Appearance:**
- Spotlight effect on target element
- Tooltip with:
  - Step number (1/5)
  - Title
  - Description (1-2 sentences)
  - Visual indicator (arrow pointing to element)
  - Next/Back/Skip buttons

**Tour Steps (Role-Aware):**

**For Teachers:**
1. Dashboard Overview: "This is your dashboard. See today's classes and pending tasks."
2. Mark Attendance: "Tap here to mark student attendance. It's quick and easy."
3. Enter Grades: "Enter grades for assessments. Changes sync automatically."
4. Send Messages: "Communicate with parents directly via SMS or WhatsApp."
5. View Reports: "Access class reports and analytics here."

**For Parents:**
1. Dashboard Overview: "Welcome! See your child's recent activity here."
2. View Grades: "Check your child's grades and progress."
3. Fee Payments: "View invoices and make payments via M-Pesa."
4. Attendance: "Monitor your child's attendance record."
5. Messages: "Read messages from teachers and school admin."

**For Students:**
1. Dashboard Overview: "Your personal dashboard shows upcoming classes and assignments."
2. View Grades: "Check your grades and teacher remarks."
3. Attendance: "See your attendance record."
4. Library: "Browse available books and your borrowing history."
5. Announcements: "Stay updated with school announcements."

**Actions:**
- Next (progresses to next step)
- Back (returns to previous step)
- Skip Tour (exits immediately)
- Finish (on last step)

---

### Microtask (Try It Now)
**Purpose:** Immediate hands-on win

**Task by Role:**

**Teacher:**
- "Try marking attendance for one student (demo class)."
- Shows demo class with 3-5 demo students
- User marks one as Present
- Celebration: "Great! That's how easy it is."

**Parent:**
- "Try viewing your child's latest grade."
- Shows one demo grade entry
- User clicks to expand details
- Celebration: "Perfect! You'll always be in the loop."

**Student:**
- "Try checking out a book from the library."
- Shows 2-3 demo books
- User clicks "Borrow"
- Celebration: "Nice! Visit the library page to explore more."

**Result:**
- Microtask marked as completed
- Analytics event: `onboarding.tour.microtask_completed`
- Proceeds to final tour step or dashboard

---

### Tour Complete Screen
**Display:**
- Success message: "You're all set!"
- Summary of what user can do next
- Links to key actions

**Quick Actions:**
- Go to Dashboard
- Explore [Primary Feature for Role]
- View Help Center

**Actions:**
- Go to Dashboard (primary CTA)

---

## 6. Resumption & Recovery

### Continue Setup Banner
**Display:**
- Persistent banner at top of screen
- Progress indicator: "Step 3 of 6 complete"
- Dismiss option

**Message:**
- "Continue where you left off. Complete your profile to unlock all features."

**Actions:**
- Continue Setup (returns to current step)
- Dismiss (hides for session, reappears on next login)

---

### Offline Mode Indicator
**Display:**
- Toast notification: "You're offline. Some features unavailable."
- Persistent icon in header

**Behavior:**
- Actions queue for sync when online
- Read-only access to cached data
- "Sync pending" badge on affected items

**Actions:**
- Retry Now (if manual trigger)
- Dismiss Notification

---

### Error Recovery Screen
**Display:**
- Friendly error message
- Reference code (for support)
- Suggested actions

**Error Types:**

1. **Validation Errors:**
   - Message: "Some information needs correction."
   - Inline field highlights
   - Action: Fix & Retry

2. **Network Errors:**
   - Message: "Connection lost. Check your internet."
   - Action: Retry

3. **Server Errors:**
   - Message: "Something went wrong on our end. (Ref: ABC123)"
   - Actions: Skip This Step, Contact Support, Retry

4. **Rate Limit:**
   - Message: "Too many attempts. Please wait 5 minutes."
   - Countdown timer
   - Action: Wait (no bypass)

---

## 7. Accessibility Features

### Keyboard Navigation
**All Screens:**
- Tab order follows visual flow (top-to-bottom, left-to-right)
- Skip to main content link (hidden until tab focus)
- Focus visible (2px outline, high contrast color)
- No keyboard traps

**Shortcuts (when enabled):**
- `Ctrl+Enter` or `Cmd+Enter`: Submit form
- `Esc`: Close modal/tooltip
- `?`: Show keyboard shortcuts cheat sheet
- Arrow keys: Navigate tour steps

---

### Screen Reader Support
**Semantic HTML:**
- Proper heading hierarchy (h1 → h2 → h3)
- ARIA labels on all interactive elements
- ARIA live regions for dynamic content (errors, success messages)
- Form labels explicitly associated with inputs

**Announcements:**
- "Step X of Y" on navigation
- Validation errors read immediately
- Success confirmations
- Loading states ("Please wait, verifying...")

---

### Visual Accessibility
**Contrast:**
- Text: 4.5:1 minimum (WCAG AA)
- Large text (18pt+): 3:1 minimum
- Interactive elements: 3:1 minimum

**Motion:**
- Respects `prefers-reduced-motion` OS setting
- Tour tooltips: slide vs. fade (reduced motion)
- Progress indicators: spinner vs. static

**Text:**
- Min font size: 14px
- Large text option: +2px all text
- Line height: 1.5 minimum
- Max line width: 80 characters

---

## 8. Internationalization

### Supported Elements
**All UI Strings:**
- Extracted to translation files (i18n)
- Dynamic interpolation: "Welcome, {name}!"
- Pluralization: "1 step remaining" vs. "2 steps remaining"

**Date & Time:**
- Formatted per locale (locale-date-format library)
- Examples: "14/01/2025" (UK), "01/14/2025" (US), "2025-01-14" (ISO)

**Numbers:**
- Decimal separator per locale (. vs ,)
- Thousands separator per locale (, vs . vs space)

**Currency:**
- Symbol placement per country (KES 1,000 vs 1,000 KES)
- Minor units handling (no decimals for KES, 2 for USD)

**Phone Numbers:**
- Country code selector with flags
- Format preview: "+254 712 345 678" (Kenya) vs "+1 (555) 123-4567" (US)

---

## 9. Mobile Responsiveness

### Layout Adaptations
**Small Screens (<768px):**
- Single column layout
- Stacked form fields
- Full-width buttons
- Bottom-sheet modals instead of centered
- Hamburger navigation
- Sticky footer for primary actions

**Touch Targets:**
- Minimum 44x44px (iOS) / 48x48dp (Android)
- Adequate spacing between tappable elements (8px min)

**Input Optimization:**
- Numeric keyboard for OTP/phone
- Email keyboard for email fields
- Date picker native controls
- File upload triggers camera option on mobile

---

## 10. Security & Privacy Indicators

### Security Badges
**Displayed Where Applicable:**
- Lock icon + "Secure connection" on password entry
- "Your data is encrypted" on sensitive forms
- "Never share your code" on OTP screen
- MFA badge on user profile after setup

### Privacy Notices
**Inline Hints:**
- "We'll never share your email" (near email input)
- "Your photo is visible only to your school" (on photo upload)
- "Notification preferences can be changed anytime" (on preferences)

### Data Collection Transparency
**On First Data Request:**
- "Why we need this: [reason]"
- Example: "We need your phone number to send important attendance alerts."

---

## 11. Progress Persistence

### Auto-Save Indicators
**Display:**
- "Saving..." (spinner, brief)
- "Saved" (checkmark, 2 seconds)
- "Save failed, retrying..." (if offline/error)

**Behavior:**
- Save on field blur (after 500ms debounce)
- Save on navigation away
- No explicit "Save" button (except final submit)

### Resume State
**Stored in DB:**
- `onboarding_state` table per user
- Includes: current step, completed steps, skipped steps, field values (non-sensitive)

**On Return:**
- Auto-resume at last incomplete step
- Show: "Continue where you left off" banner
- Option to start over (with confirmation)

---

## 12. Success Metrics & Feedback

### Completion Celebration
**On Final Step:**
- Confetti animation (respect reduced motion)
- Success message: "Welcome aboard, {name}!"
- Summary of achievements: "Profile complete, notifications set, tour finished"

**Actions:**
- Go to Dashboard (primary)
- Invite Others (if role permits)

### Feedback Prompt (Optional)
**After Completion:**
- "How was your onboarding experience?" (1-5 stars)
- Optional comment box
- "Help us improve" framing

**Actions:**
- Submit Feedback
- Skip

---

## 13. Help & Support Access

### Contextual Help
**On Every Screen:**
- "?" icon in header
- Tooltip on hover: "Help"
- Click: Opens help panel (slide-in)

**Help Panel Contents:**
- Step-specific tips
- FAQs (top 3)
- Search help articles
- Contact support (if stuck)

### Support Bubble
**Fixed Position:**
- Bottom-right corner
- "Need help?" button
- Opens chat/contact form

**Behavior:**
- Does not block primary content
- Dismissible
- Reappears after 30 seconds if user stalled (no interaction)

---

## UI Component Library (Reusable)

### Form Components
- Text Input (with label, hint, error, character count)
- Select Dropdown (with search, multi-select option)
- Checkbox (with label, indeterminate state)
- Radio Group (with descriptions)
- Toggle Switch (with label, on/off text)
- File Upload (drag-drop area, file list, progress)
- Date Picker (calendar, keyboard input, range)
- Time Picker (12/24 hour, scroll wheels or input)
- Color Picker (swatches, hex input, HSL support)
- Phone Input (country code selector, format validation)

### Feedback Components
- Toast Notification (success, error, info, warning)
- Banner (persistent, dismissible, with action)
- Progress Bar (determinate, indeterminate)
- Spinner (inline, overlay, with message)
- Empty State (with illustration, message, action)
- Error State (with icon, message, retry action)

### Layout Components
- Card (with header, content, footer)
- Modal (centered, bottom-sheet on mobile)
- Drawer (slide-in from side)
- Stepper (horizontal, vertical, with validation)
- Tabs (with underline, pill style)
- Accordion (expandable sections)

### Navigation Components
- Breadcrumb (with back action)
- Pagination (with page numbers, prev/next)
- Menu (dropdown, with icons, sections)
- Bottom Navigation (mobile, max 5 items)

### All Components:
- Keyboard accessible
- Screen reader friendly (ARIA)
- Theme-aware (light/dark mode)
- Responsive (mobile/tablet/desktop)
- Loading states
- Error states
- Disabled states
