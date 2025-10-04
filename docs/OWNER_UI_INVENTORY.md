# Owner UI Control Inventory

## 1. Tenant & Branding

### Organization Profile
**Fields:**
- Organization Name (text, 3-200 chars, required)
- Country (select from country_presets, required)
- Timezone (select, auto-detected, required)
- Locale (select, default from country, required)
- Academic Year Start (date, required)
- Academic Year End (date, must be after start, required)

**Validations:**
- Name: 3-200 characters, no special chars except spaces, hyphens, apostrophes
- Academic year: end > start, reasonable range (1-365 days)

**Actions:**
- Save (with autosave indicator)
- Preview (shows how org appears to users)

---

### Theme & Branding
**Fields:**
- Logo Upload (image, max 5MB, PNG/JPG/SVG)
- Primary Color (color picker, HSL, affects buttons, links)
- Secondary Color (color picker, HSL, affects accents)
- Background Color (color picker, HSL)
- Text Color (color picker, HSL, auto-validated for contrast)
- Subdomain (text, 3-63 chars, DNS-safe, unique check)
- Custom Domain (text, optional, DNS validation)

**Validations:**
- Logo: dimensions 200x200 to 800x800, aspect ratio 1:1 to 2:1
- Colors: valid HSL, contrast ratio AA for text on background
- Subdomain: lowercase, alphanumeric + hyphens, not reserved keywords
- Domain: valid DNS, CNAME/A record check

**Actions:**
- Upload Logo (with preview)
- Reset to Defaults
- Test Subdomain Availability
- Verify Custom Domain DNS

---

## 2. Billing & Plans

### Current Plan
**Display:**
- Plan Name & Tier
- Monthly/Annual Price
- Current Billing Period
- Usage This Period (students, staff, storage, comms sent)
- Overage Status (if any)

**Actions:**
- Change Plan (modal with comparison)
- View Plan Details
- Upgrade Now

---

### Usage & Limits
**Display:**
- Students: X / Y (progress bar)
- Staff: X / Y (progress bar)
- Storage: X GB / Y GB (progress bar)
- SMS Sent: X / Y (progress bar)
- WhatsApp Sent: X / Y (progress bar)

**Alerts Configuration:**
- Warning Threshold (%, default 80%)
- Critical Threshold (%, default 95%)
- Notification Channels (email, SMS, in-app)

**Actions:**
- Set Alert Thresholds
- Test Alert Notification

---

### Payment Methods
**List View:**
- Method Type (M-Pesa, Stripe Card, Bank Transfer)
- Last 4 Digits / Account Info
- Expiry Date
- Default Flag
- Status (active, expired, failed)

**Actions:**
- Add Payment Method
- Set as Default
- Remove
- Retry Failed Payment

---

### Invoices
**List View:**
- Invoice Number
- Date
- Amount
- Status (paid, pending, overdue, failed)
- Download PDF

**Filters:**
- Date Range
- Status
- Amount Range

**Actions:**
- Download Invoice
- Email Invoice
- Retry Payment

---

### Subscription Management
**Fields:**
- Pause Subscription (with resume date picker)
- Cancel Subscription (with reason dropdown, confirmation)
- Proration Preview (shows credits/charges)

**Actions:**
- Pause (with confirmation)
- Resume
- Cancel (with feedback survey)

---

## 3. Integrations Hub

### M-Pesa Configuration
**Fields:**
- Provider (dropdown: Safaricom, Airtel, default Safaricom)
- Environment (sandbox/production toggle)
- Consumer Key (password field, required)
- Consumer Secret (password field, required)
- Shortcode (text, 5-7 digits, required)
- Passkey (password field, required)
- Callback URL (auto-generated, display only)

**Validations:**
- Shortcode: numeric, 5-7 digits
- All secrets: not empty when enabling

**Actions:**
- Test Connection (shows: auth success, STK push test)
- Save Configuration
- Enable/Disable
- Rotate Keys (shows new values)
- View Webhook Logs (last 100)

**Test Results:**
- Authentication: Success/Failure + time
- STK Push Test: Success/Failure + response
- Last Webhook: timestamp, status, payload preview

---

### SMS Configuration
**Fields:**
- Provider (dropdown: Twilio, AfricasTalking, other)
- API Key (password field, required)
- Sender ID (text, registered sender name, required)
- Webhook URL (auto-generated, display only)

**Validations:**
- Sender ID: alphanumeric, 3-11 chars, must be pre-registered

**Actions:**
- Test Connection
- Send Test SMS (to specified number)
- Enable/Disable
- View Delivery Reports (last 100)

**Test Results:**
- Authentication: Success/Failure
- Test Message Sent: Success/Failure + delivery status
- Cost Estimate: per message

---

### WhatsApp Configuration
**Fields:**
- Provider (dropdown: Twilio, 360Dialog, Meta Business)
- Phone Number ID (text, required)
- Access Token (password field, required)
- Business Account ID (text, required)
- Webhook Verify Token (auto-generated, display only)

**Validations:**
- Phone Number ID: numeric
- All fields required when enabling

**Actions:**
- Verify Connection
- Send Test Message (template required)
- Enable/Disable
- View Message Status (last 100)

**Test Results:**
- Account Verified: Success/Failure
- Template Test: Success/Failure + message ID
- Webhook Status: active/inactive

---

### Email Configuration (Optional)
**Fields:**
- SMTP Host (text)
- SMTP Port (number, default 587)
- Username (text)
- Password (password field)
- From Address (email, required)
- From Name (text, optional)

**Validations:**
- From Address: valid email format
- Port: 25, 465, 587, or 2525

**Actions:**
- Test SMTP Connection
- Send Test Email
- Check DKIM/SPF Records
- Enable/Disable

**Test Results:**
- SMTP Auth: Success/Failure
- Test Email Sent: Success/Failure + delivery time
- DKIM Status: pass/fail/not configured
- SPF Status: pass/fail/not configured

---

## 4. RBAC & Access

### Roles Matrix
**Display:**
Table with:
- Rows: System Roles (Owner, Admin, Principal, Teacher, Finance, Exam Officer, Student, Parent)
- Columns: Permissions (grouped by module)
- Cells: Checkboxes (some disabled/system-enforced)

**Permission Groups:**
- Students: view, create, edit, delete, enroll
- Staff: view, create, edit, delete, assign roles
- Academics: view, create, edit, delete, publish
- Finance: view invoices, create invoices, record payments, refunds
- Reports: view own, view all, export, print
- Settings: view, edit tenant, edit integrations, manage users
- Communications: send, view history, manage templates

**Actions:**
- Edit Role Permissions (modal with save/cancel)
- Create Custom Role
- Clone Role

**Validations:**
- Owner permissions cannot be reduced
- At least one Owner must exist
- Certain permissions require others (e.g., delete requires edit)

---

### User Management
**List View:**
- Name
- Email
- Role(s)
- Status (active, invited, suspended)
- Last Login
- Actions (edit, suspend, delete)

**Filters:**
- Role
- Status
- School (if multi-school)

**Actions:**
- Invite User (email/SMS)
- Edit User (roles, schools)
- Suspend User
- Delete User (with confirmation)
- Resend Invite
- Reset Password (send link)

---

### SSO Configuration (Optional)
**Fields:**
- Enable SSO (toggle)
- Provider (dropdown: Google, Microsoft, SAML)
- Client ID (text)
- Client Secret (password)
- Redirect URI (auto-generated)
- Auto-Provision Users (checkbox)
- Default Role for New Users (dropdown)

**Actions:**
- Test SSO Login
- Enable/Disable
- Sync Users Now

---

### MFA Policy
**Fields:**
- Enforce MFA (dropdown: disabled, optional, required for admins, required for all)
- Allowed Methods (checkboxes: TOTP, SMS, Email)
- Grace Period (number, days)

**Actions:**
- Save Policy
- Test MFA Enrollment Flow

---

## 5. Data Management

### Import History
**List View:**
- Import Date
- Type (Students, Staff, Courses, Grades)
- File Name
- Rows Processed
- Rows Success
- Rows Error
- Status (completed, failed, in progress)
- Actions (view errors, re-run, rollback)

**Actions:**
- Download Template (for each type)
- New Import
- View Error Report (row-by-row)
- Re-run Import (with fixes)
- Rollback Last Import (if supported)

---

### Import Workflow
**Steps:**
1. Select Type (dropdown)
2. Download Template (with sample data)
3. Upload File (CSV/XLSX, max 10MB)
4. Dry-Run Validation (shows errors/warnings table)
5. Preview (first 10 rows + summary)
6. Confirm & Commit
7. Processing (progress bar)
8. Results (success/error summary + details)

**Validations:**
- File format: CSV or XLSX only
- Columns match template
- Required fields present
- Data type validation
- Business logic (e.g., unique admission numbers)

**Error Display:**
- Row number, Column, Value, Error message, Suggestion

---

### Export Options
**Formats:**
- CSV
- Excel (XLSX)
- PDF (for reports)

**Filters:**
- Date Range
- Entity Type
- Schools (if multi-school)
- Custom Fields

**Actions:**
- Export Now (with email when ready)
- Schedule Export (recurring)

---

### Field Mappings
**Purpose:** Map CSV columns to system fields

**Display:**
- System Field → CSV Column (dropdown)
- Sample Value (from uploaded file)
- Validation Status

**Actions:**
- Save Mapping Template
- Load Mapping Template
- Auto-Detect Mapping

---

## 6. Feature Flags

### Available Features
**List View:**
- Feature Name
- Description
- Status (enabled/disabled for tenant)
- Tier Required (if gated)
- Beta Flag

**Actions:**
- Enable Feature (with confirmation if beta)
- Disable Feature
- View Documentation

**Tooltips:**
- Explanation of feature
- Prerequisites
- Impact of enabling/disabling

---

## 7. Templates

### Communication Templates
**List View:**
- Template Name
- Type (SMS, WhatsApp, Email)
- Status (draft, approved, archived)
- Last Modified
- Actions (edit, test, approve, archive)

**Editor:**
- Name (text, required)
- Type (dropdown, required)
- Subject (for email, text)
- Body (textarea with variables picker, required)
- Variables (list with insert buttons): {student_name}, {guardian_name}, {amount}, {due_date}, etc.
- Preview (with sample data)

**Actions:**
- Save Draft
- Send Test (to specified recipient)
- Submit for Approval (if workflow enabled)
- Approve (admin only)
- Archive

**Validations:**
- SMS: ≤160 chars (or show segment count)
- WhatsApp: template must be approved by Meta (if production)
- Variables: all used variables must be valid

---

### Fee Notice Templates
**Similar to Comms Templates but specific to billing:**
- Variables: {invoice_number}, {total_amount}, {due_date}, {balance}, etc.

---

### Grade Report Templates
**Purpose:** Customize report cards

**Editor:**
- Template Name
- Layout (dropdown: standard, detailed, minimal)
- Include Fields (checkboxes): grades, attendance, conduct, remarks, mean scores
- Custom Header Text (textarea)
- Custom Footer Text (textarea)
- Logo Placement (dropdown)

**Actions:**
- Save Template
- Preview with Sample Data
- Set as Default

---

## 8. Observability

### Onboarding Funnel
**Display:**
- Visual funnel chart
- Step-by-step conversion rates
- Average time per step
- Drop-off points (highlighted)

**Filters:**
- Date Range (last 7d, 30d, 90d, custom)
- Persona (Owner, End User)

**Metrics:**
- Started: count
- Completed: count + %
- Average Duration: time
- Skipped Steps: top 3 with reasons

---

### Error Catalog
**List View:**
- Error Code
- Error Message
- Frequency (last 30d)
- First Seen
- Last Seen
- Impacted Users

**Filters:**
- Severity (error, warning, info)
- Module (onboarding, integrations, imports, etc.)
- Date Range

**Actions:**
- View Error Details (stack trace, context)
- Mark as Known Issue
- Create Support Ticket

---

### Integration Health
**Dashboard:**
- Service: M-Pesa, SMS, WhatsApp, Email
- Status: operational, degraded, down
- Uptime (last 30d): %
- Avg Response Time: ms
- Error Rate: %
- Last Successful Call: timestamp

**Actions:**
- Run Health Check Now
- View Service Logs

---

### Success Metrics (Last 30 Days)
**Display:**
- Onboarding Completion Rate: %
- Time to First Value (median): minutes
- Integration Test Pass Rate: %
- Import Success Rate: %
- User Invite Acceptance Rate: %

---

## 9. Security & Compliance

### Audit Log
**List View:**
- Timestamp
- User
- Action (created, updated, deleted, viewed)
- Entity Type (student, invoice, template, etc.)
- Entity ID
- Changes (before/after if applicable)
- IP Address

**Filters:**
- Date Range
- User
- Action Type
- Entity Type

**Actions:**
- Export Audit Log
- View Details

---

### Data Retention Settings
**Fields:**
- Retain Audit Logs (dropdown: 30d, 90d, 1yr, 2yrs, forever)
- Retain Deleted Records (checkbox + days)
- Auto-Delete Old Communications (checkbox + days)
- Archive Old Academic Years (checkbox, after X years)

**Actions:**
- Save Settings
- Preview Impact (how much data will be affected)

---

### Consent Records
**Display:**
- User Name
- Policy Name
- Version
- Accepted Date
- IP Address

**Actions:**
- View Policy Text
- Export Consent Records

---

## 10. Support & Recovery

### Panic Mode
**Purpose:** Temporarily disable outgoing communications

**Controls:**
- Enable Panic Mode (toggle with confirmation)
- Reason (textarea)
- Disable Until (datetime picker or manual)

**Actions:**
- Enable (shows countdown timer)
- Disable Immediately

**Impact:**
- All scheduled SMS/WhatsApp/Email paused
- Manual sends show warning
- Banner displayed to admins

---

### Contact Support
**Form:**
- Subject (text, required)
- Category (dropdown: billing, technical, feature request)
- Priority (dropdown: low, medium, high, urgent)
- Description (textarea, required)
- Attachments (optional, max 10MB)

**Actions:**
- Submit Ticket (includes debug bundle if technical)
- View My Tickets

---

### Debug Bundle Export
**Purpose:** Non-PII logs and metrics for support

**Contents:**
- Integration health status
- Recent error logs (sanitized)
- Configuration summary (no secrets)
- Usage metrics
- Browser/environment info

**Actions:**
- Generate Bundle (downloads .zip)
- Auto-include in Support Ticket

---

## 11. Shortcuts & Presets

### Country Presets (on org setup)
**Auto-applies:**
- Timezone
- Locale
- Date/Time Format
- Phone Format
- Currency
- Academic Calendar Template
- Grading Scheme Template
- Common Fee Types

---

### Template Library
**Pre-built templates for:**
- SMS: fee reminder, payment confirmation, absentee alert
- WhatsApp: welcome message, grade notification, event reminder
- Email: invoice, receipt, report card
- Fee schedules: tuition, boarding, transport, exams
- Grading schemes: IGCSE, KCSE, IB, US letter grades

**Actions:**
- Browse Templates
- Use Template (copies to tenant)
- Customize
