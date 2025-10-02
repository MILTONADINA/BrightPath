# UI Copy Guidelines — SchoolHub

## Voice & Tone

### Brand Voice
- **Professional yet approachable**: We're experts, but not intimidating
- **Clear and direct**: No jargon unless necessary, explain when used
- **Empowering**: Users are capable; we're here to help
- **African context-aware**: References, examples, and assumptions fit African education systems

### Tone by Context
| Context | Tone | Example |
|---------|------|---------|
| Onboarding | Encouraging, guiding | "Let's set up your school in just a few steps" |
| Errors | Calm, helpful | "We couldn't process your payment. Here's what to try next..." |
| Success | Celebratory but brief | "Payment successful! Setting up your school..." |
| Empty states | Optimistic, actionable | "No students yet? Let's add your first class" |
| Locked features | Informative, upgrade-friendly | "Upgrade to Silver to unlock WhatsApp notifications" |

---

## Core Principles

### 1. Put Action First
❌ "You can click here to add a student"  
✅ "Add student"

### 2. Be Specific
❌ "An error occurred"  
✅ "Your M-Pesa payment timed out. Try again or use a different method"

### 3. Use Familiar Terms
- "Class" not "Cohort" (unless university context)
- "Term" not "Semester" (unless university)
- "Marks" not "Scores" (depends on country; default to local preference)
- "Form 1, Form 2" (Kenya) vs "JSS 1, JSS 2" (Nigeria) — auto from country preset

### 4. Front-load Important Info
❌ "If you want to enable WhatsApp notifications, you need to upgrade to the Silver plan"  
✅ "Upgrade to Silver to enable WhatsApp notifications"

### 5. Avoid Negative Framing
❌ "Don't forget to verify your email"  
✅ "Verify your email to continue"

---

## Component-Specific Copy

### Buttons

#### Primary Actions
- Keep to 2-3 words max
- Start with verb
- Be specific about outcome

**Examples**:
- "Create Account"
- "Send Invite"
- "Record Payment"
- "Download Report"
- "Save Changes"

#### Secondary Actions
- "Cancel"
- "Skip for now"
- "Go back"
- "Learn more"

#### Destructive Actions
- "Delete class" (not "Delete")
- "Remove student"
- "Suspend account"

Always confirm destructive actions with explicit copy:
> "Delete 'Form 2A'? This cannot be undone. Students will be unenrolled."

### Form Labels & Helpers

#### Labels
- Always visible (not just placeholders)
- Sentence case
- No periods unless question

**Examples**:
- "Full name"
- "Work email"
- "Phone number"
- "How many students?"

#### Helper Text
- Appears below input
- Explains format, constraints, or purpose
- Use for complex or unfamiliar fields

**Examples**:
- "Use your work email for official school communications"
- "Format: 254XXXXXXXXX (10 digits after country code)"
- "Must be at least 10 characters with uppercase, lowercase, and numbers"

#### Placeholder Text (optional)
- Shows example only
- Never required information

**Examples**:
- "john.doe@school.ac.ke"
- "254712345678"
- "Nairobi Academy"

### Validation Messages

#### Format
- Appear inline below field
- Red text with warning icon
- Specific about what's wrong and how to fix

#### Error Examples
❌ "Invalid input"  
✅ "Email address must include @"

❌ "Password too short"  
✅ "Password must be at least 10 characters"

❌ "Phone number incorrect"  
✅ "Phone number must start with 254 and have 12 digits"

#### Success Feedback
- Green text with checkmark
- Brief confirmation

**Examples**:
- "Email verified ✓"
- "Payment successful ✓"
- "Changes saved ✓"

### Empty States

#### Structure
1. Icon/illustration (optional)
2. Heading (what's missing)
3. Explanation (why it's empty / what it's for)
4. Primary action (what to do next)

**Examples**:

**Students Tab (empty)**
> **No students yet**  
> Add your first class to start tracking attendance, grades, and fees.  
> [Add student]

**Invoices Tab (empty)**
> **No invoices issued**  
> Create invoices for student fees. You can generate them individually or in bulk.  
> [Create invoice]

**Grades Tab (no assessments)**
> **No assessments created**  
> Set up your first assessment to record student grades.  
> [Create assessment]

### Locked Features (Plan Gating)

#### Pattern
1. Show feature UI (dimmed/disabled)
2. Badge: "Requires [Plan]"
3. Brief benefit statement
4. Clear upgrade path

**Example (WhatsApp notifications)**:
> **WhatsApp Notifications** 🔒 _Silver Plan_  
> Send instant updates to parents via WhatsApp. Reach them where they are.  
> [Upgrade to Silver] or [Request upgrade]

**Example (API access)**:
> **API Access** 🔒 _Gold Plan_  
> Integrate SchoolHub with your existing systems. Full REST API with webhooks.  
> [View Gold features] [Request upgrade]

### Loading States

#### Short operations (<3s)
- Spinner + brief text
- "Loading..."
- "Saving..."
- "Processing payment..."

#### Long operations (>3s)
- Progress indicator (if determinable)
- Descriptive text
- "Generating report... this may take a minute"
- "Importing 250 students... 45% complete"

#### Background operations
- Toast notification
- "Generating report in background. We'll email you when it's ready."

### Success Messages

#### Toasts (brief)
- Green background
- Checkmark icon
- 1-line message
- Auto-dismiss in 3-5s

**Examples**:
- "Student added successfully"
- "Payment recorded"
- "Grades published"
- "Invitation sent"

#### Banners (persistent until action)
- Top of page
- Can be dismissed
- Include action if needed

**Example**:
> ✓ Your payment was successful! Your Silver plan is now active. [Dismiss]

### Error Messages

#### Recoverable Errors
- Red banner or toast
- Explain what happened
- Suggest fix(es)
- Retry option if applicable

**Examples**:

**Payment failure**:
> Your payment couldn't be processed. Your card was declined. Try a different card or contact your bank. [Try again]

**M-Pesa timeout**:
> Your M-Pesa payment request expired. Please initiate a new payment. [Try again]

**Network error**:
> Connection lost. Check your internet and try again. [Retry]

#### Non-recoverable Errors
- Explain limitation
- Suggest alternative if possible

**Example**:
> You've reached your student limit (200). Upgrade to Silver for up to 500 students. [Upgrade now]

### Confirmation Dialogs

#### Destructive Actions
- Modal dialog
- Clear heading (question form)
- Explain consequence
- Require explicit confirmation

**Example (delete class)**:
> **Delete 'Form 2A'?**  
> This will unenroll all 35 students and delete grades. This action cannot be undone.  
> [Cancel] [Delete class]

**Example (suspend user)**:
> **Suspend teacher account?**  
> John Doe will no longer be able to log in. Their classes will remain assigned.  
> [Cancel] [Suspend account]

### Help & Guidance

#### Tooltips
- Appear on hover/focus
- 1-2 lines max
- Clarify UI element purpose

**Examples**:
- "Attendance rate for this student over the current term"
- "GPA: Grade Point Average calculated from all subjects"
- "SMS credits remaining this month"

#### Info Boxes
- Blue background
- Info icon
- Explain concept or feature
- Can include link

**Example**:
> ℹ️ **About plan limits**  
> Your Bronze plan supports up to 200 students. If you exceed this, you'll be prompted to upgrade. [Learn about plans]

#### Contextual Help
- "?" icon next to complex sections
- Opens popover or side panel
- Includes example

**Example (grading scale)**:
> **How grading scales work**  
> Define grade bands (A, B, C...) with min/max marks and points. Students' marks are automatically converted to grades.  
> Example: A = 80-100 (12 points)

### Notifications (in-app)

#### Structure
1. Icon (type-specific)
2. Title (what happened)
3. Brief detail
4. Action (optional)
5. Timestamp

**Examples**:

**Grade released**:
> 📊 **Grades released**  
> Form 2A Mathematics Term 1 grades are now visible to students and parents.  
> _2 minutes ago_

**Payment received**:
> 💰 **Payment received**  
> KES 12,500 from Jane Wanjiku for Invoice #2024-0456.  
> [View invoice]  
> _10 minutes ago_

**Attendance alert**:
> ⚠️ **Low attendance alert**  
> John Kamau has been absent for 5 consecutive days.  
> [View details]  
> _1 hour ago_

### Email Copy

#### Verification Email
**Subject**: Verify your SchoolHub account

> Hi [Name],
> 
> Welcome to SchoolHub! Click the link below to verify your email and complete your school setup:
> 
> [Verify Email Address]
> 
> This link expires in 24 hours.
> 
> If you didn't create a SchoolHub account, you can safely ignore this email.
> 
> —  
> The SchoolHub Team

#### Password Reset
**Subject**: Reset your SchoolHub password

> Hi [Name],
> 
> Someone requested a password reset for your SchoolHub account. Click below to create a new password:
> 
> [Reset Password]
> 
> This link expires in 1 hour.
> 
> If you didn't request this, your account is still secure. No changes have been made.
> 
> —  
> The SchoolHub Team

#### Invitation (Staff)
**Subject**: You've been invited to [School Name] on SchoolHub

> Hi [Name],
> 
> [Principal Name] has invited you to join [School Name] as a [Role] on SchoolHub.
> 
> SchoolHub is our school management system where you'll manage attendance, grades, and more.
> 
> [Accept Invitation & Create Account]
> 
> This invitation expires in 7 days.
> 
> Need help? Reply to this email.
> 
> —  
> The SchoolHub Team

#### Payment Receipt
**Subject**: Payment receipt — Invoice #[number]

> Hi [Name],
> 
> Thank you for your payment of [Currency] [Amount] for Invoice #[number].
> 
> **Payment Details**  
> Amount: [Currency] [Amount]  
> Method: [M-Pesa / Bank Card]  
> Date: [Date]  
> Reference: [Ref]
> 
> [View Invoice] [Download Receipt]
> 
> Questions about this payment? Reply to this email.
> 
> —  
> The SchoolHub Team

---

## Country-Specific Adaptations

### Kenya
- "Form 1, Form 2..." (secondary)
- "KCSE" grading (A, A-, B+...)
- "M-Pesa" payment default
- Currency: KES

### Nigeria
- "JSS 1, JSS 2..." (junior secondary)
- "SS 1, SS 2..." (senior secondary)
- "WASSCE" grading
- Multiple mobile money options
- Currency: NGN

### Uganda
- "S.1, S.2..." (secondary)
- "UNEB" grading
- "Mobile Money" (MTN, Airtel)
- Currency: UGX

### South Africa
- "Grade 10, Grade 11, Grade 12"
- "NSC" grading (1-7 scale)
- Bank card primary, SnapScan/Zapper
- Currency: ZAR

### Tanzania
- "Form I, Form II..."
- "NECTA" grading
- "M-Pesa" (Vodacom) and Tigo Pesa
- Currency: TZS

---

## Accessibility Copy

### Alt Text for Images
- Describe content and function
- Keep concise
- Avoid "image of" or "picture of"

**Examples**:
- "Student attendance heatmap showing 5-day view"
- "Grade distribution bar chart for Mathematics"
- "SchoolHub logo"

### Link Purpose
- Screen reader users should understand link purpose without context
- Avoid "click here" or "read more"

❌ "To learn about plans, click here"  
✅ "Learn about SchoolHub plans"

### ARIA Labels
- For icon-only buttons
- For complex interactions

**Examples**:
- `<button aria-label="Delete student John Kamau">🗑️</button>`
- `<button aria-label="Export attendance report">📥 Export</button>`

---

## Localization Notes

### Future Multi-language Support
- All copy strings in translation files
- Avoid concatenation (different word order)
- Account for text expansion (German ~30% longer)
- RTL support (Arabic if needed)

### Cultural Sensitivity
- Avoid assumptions about school structures
- Respect local naming conventions
- Be aware of date/time format preferences
- Currency always explicit (no $ unless USD)

---

## Copy Checklist

Before shipping any new copy:
- ✅ Is it specific and actionable?
- ✅ Does it use familiar terms for African educators?
- ✅ Is the tone appropriate for the context?
- ✅ Are errors helpful, not just descriptive?
- ✅ Does it work for screen readers?
- ✅ Is it concise (mobile-friendly)?
- ✅ Have we front-loaded key information?
- ✅ Does it avoid negative framing?
- ✅ Is it free of jargon or technical terms (unless necessary)?
- ✅ Does it respect the user's time and intelligence?
