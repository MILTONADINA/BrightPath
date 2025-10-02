# Principal Onboarding Flows — SchoolHub

## Overview
Two symmetrical entry paths supporting real-world user journeys:
- **Path A**: Account-first → Plan Selection → Payment → Setup
- **Path B**: Plan-first → Account Creation → Payment → Setup

Both paths require email verification and payment before tenant access.

---

## Path A: Account-First Flow

### Screen 1: Create School Admin Account
**Route**: `/auth/signup/principal`

**Purpose**: Capture Principal identity and basic school context

**Fields**:
- Full Name (required, 2-100 chars)
- Work Email (required, valid email, unique)
- Password (required, ≥10 chars, 3 character classes, breach check)
- School Name (required, 2-100 chars)
- Country (required, dropdown from presets)
- Institution Level (required: Primary/Secondary/TVET/University)

**Validation**:
- Email: Real-time uniqueness check
- Password: Live strength meter with checklist
- All fields: Required validation with specific error messages

**Actions**:
1. Submit → Create auth.users record (unconfirmed)
2. Create profiles record (tenant_id null, awaiting_verification: true)
3. Send verification email (60s resend cooldown)
4. Redirect to email verification gate

**Copy**:
- Heading: "Create your school admin account"
- Subheading: "You'll be the Principal/Primary Administrator"
- Email helper: "Use your work email for official communications"
- Password helper: "Must include uppercase, lowercase, and numbers"
- CTA: "Create Account & Continue"

---

### Screen 2: Email Verification Gate
**Route**: `/auth/verify-email`

**State**: Blocks access until email confirmed

**UI Elements**:
- Large envelope icon
- "Check your email" heading
- Email address shown
- "Resend verification email" button (60s cooldown)
- Countdown timer for resend
- Status messages (sending, sent, error)

**Behavior**:
- Auto-check verification status every 5s
- On verification → create tenant + school records
- Update profile with tenant_id and school_id
- Redirect to plan selection

**Copy**:
- Heading: "Verify your email address"
- Body: "We sent a verification link to [email]. Click the link to continue setting up your school."
- Resend: "Didn't receive it? Resend email"
- Cooldown: "You can resend in [X] seconds"
- Error: "Failed to send email. Please try again or contact support."

---

### Screen 3: Plan Selection
**Route**: `/onboarding/select-plan`

**Purpose**: Choose subscription tier

**Layout**: Comparison table with 5 columns

**Plans Displayed**:
1. **Free** (14-day trial, converts to paid)
   - 50 students
   - 5 staff
   - Basic reports
   - Email support (48h)
   - Price: KES 0/month

2. **Bronze**
   - 200 students
   - 20 staff
   - Advanced reports
   - SMS alerts (500/mo)
   - Email support (24h)
   - Price: KES 15,000/month

3. **Silver**
   - 500 students
   - 50 staff
   - All reports + analytics
   - SMS alerts (2,000/mo)
   - WhatsApp notifications
   - Priority support (12h)
   - Price: KES 35,000/month

4. **Gold**
   - 1,000 students
   - 100 staff
   - Custom reports + API
   - SMS alerts (5,000/mo)
   - WhatsApp + Email
   - Dedicated support (4h)
   - Data residency options
   - Price: KES 70,000/month

5. **Platinum**
   - Unlimited students
   - Unlimited staff
   - Full feature access
   - Unlimited messaging
   - All channels
   - 24/7 support (1h SLA)
   - Custom integrations
   - Price: KES 150,000/month

**Custom Enterprise**:
- "Need something specific?" link
- Routes to Contact Sales form
- Captures: school size, special requirements, contact preference

**Feature Highlights** (per plan):
- Student & Staff Limits
- Grading & Assessments
- Attendance Tracking
- Fee Management
- SMS/WhatsApp Credits
- Report Types
- Support SLA
- Storage Limits
- API Access
- Custom Integrations

**Actions**:
- "Start Free Trial" (Free)
- "Select [Plan]" (Paid tiers)
- "Contact Sales" (Custom)

**Copy**:
- Heading: "Choose the right plan for your school"
- Subheading: "Start with a 14-day free trial. No credit card required."
- Badge: "Most Popular" (on Silver)
- CTA: "Continue to Payment"

---

### Screen 4: Billing & Payment
**Route**: `/onboarding/payment`

**Purpose**: Collect payment and finalize subscription

**Summary Panel** (left side):
- Plan name and features
- Seat calculation (students + staff)
- Subtotal
- Multi-school discount (if applicable)
- Tax (if applicable)
- Total amount
- Currency (from country preset)
- Billing cadence toggle (Monthly/Annual with 15% discount)

**Payment Form** (right side):

**Billing Contact**:
- Full Name (pre-filled from signup)
- Email (pre-filled)
- Phone (required, E.164 format)
- Organization (optional, for multi-school)

**Payment Method**:
- M-Pesa (Kenya, Tanzania)
- Mobile Money (Uganda, Ghana, Rwanda, Zambia)
- Bank Card (all countries)
- Bank Transfer (manual verification)

**M-Pesa Flow**:
1. Enter phone number (254XXXXXXXXX format)
2. Click "Send Payment Request"
3. Show: "Check your phone for M-Pesa prompt"
4. Poll payment status
5. On success → create subscription
6. On timeout → show retry option

**Card Flow**:
1. Stripe payment element
2. Name on card
3. Card number, Expiry, CVC
4. Billing address
5. Submit → Stripe confirms
6. Create subscription

**Actions**:
- "Complete Payment" → process payment
- On success → create plan_instances record with template snapshot
- Send receipt email
- Redirect to setup wizard

**Copy**:
- Heading: "Complete your subscription"
- Subheading: "Your 14-day free trial starts today. You won't be charged until [date]."
- Payment button: "Complete Setup"
- Processing: "Processing payment..."
- Success: "Payment successful! Setting up your school..."
- Error: "Payment failed. Please try again or contact support."

---

### Screen 5: Setup Wizard
**Route**: `/onboarding/setup`

**Purpose**: Configure essential school settings

**Step 1: Academic Calendar**
- Current Academic Year (auto: 2025)
- Start Date (date picker)
- End Date (date picker)
- Terms/Semesters:
  - Term 1: Jan-Apr
  - Term 2: May-Aug
  - Term 3: Sep-Dec
  - (Editable, add/remove)

**Step 2: Grading System**
- Pre-filled from country preset
- Editable grade bands:
  - A: 80-100 (12 points)
  - B: 70-79 (10 points)
  - C: 60-69 (8 points)
  - D: 50-59 (6 points)
  - E: 0-49 (0 points)

**Step 3: Invite Initial Staff**
- Email addresses (one per line or comma-separated)
- Auto-assign role: Teacher (can change later)
- Send invite emails immediately
- Skip option available

**Actions**:
- "Save & Continue" (each step)
- "Complete Setup" (final step)
- On completion → redirect to `/dashboard`

**Copy**:
- Heading: "Let's set up your school"
- Step 1 subheading: "Define your academic year and terms"
- Step 2 subheading: "Choose your grading system (you can customize later)"
- Step 3 subheading: "Invite your teaching staff to get started"
- Skip link: "Skip for now, I'll do this later"
- Complete: "Start Managing Your School"

---

## Path B: Plan-First Flow

### Screen 1: Plan Selection
**Route**: `/plans` (public page)

**Same as Path A Screen 3**, but:
- No auth required
- "Get Started" CTAs
- Selected plan stored in session/localStorage

**Copy**:
- Heading: "Choose your SchoolHub plan"
- Subheading: "Trusted by over 500 schools across Africa"
- CTA: "Get Started with [Plan]"

---

### Screen 2: Create Account
**Route**: `/auth/signup/principal?plan=[selected]`

**Same as Path A Screen 1**, but:
- Plan badge shown at top: "You're signing up for: Silver Plan"
- Pre-context about selected plan benefits

**Copy**:
- Heading: "Create your admin account"
- Subheading: "Complete signup for the [Plan] plan"

---

### Screens 3-5: Email Verification → Payment → Setup
**Identical to Path A Screens 2, 4, 5**

---

## State Management

### Session Persistence
```javascript
{
  signupFlow: 'account-first' | 'plan-first',
  selectedPlan: 'free' | 'bronze' | 'silver' | 'gold' | 'platinum',
  accountData: {
    fullName: string,
    email: string,
    schoolName: string,
    country: string,
    institutionLevel: string
  },
  emailVerified: boolean,
  paymentCompleted: boolean,
  setupCompleted: boolean,
  currentStep: number
}
```

### Abandonment Recovery
- User abandons after email verification → email sent after 24h with "Complete your setup" link
- User abandons after plan selection → "Your plan is waiting" email after 48h
- All abandon emails include direct resume link with session restoration

---

## Error States & Recovery

### Email Verification Failures
- Email not received → Resend with cooldown
- Spam folder → Guidance text with "Check spam" link
- Wrong email → "Change email address" option (limited to 2 changes)

### Payment Failures
- Card declined → Show specific error, suggest alternative method
- M-Pesa timeout → "Request expired. Try again"
- Insufficient funds → Clear message with retry option
- Multiple failures (3+) → Escalate to support, offer bank transfer

### Network/System Errors
- Offline → Queue actions, show banner
- Server error → Friendly message, auto-retry
- Timeout → "Taking longer than expected" with cancel option

---

## Acceptance Criteria

### Path A
- ✅ Email verification blocks progress until confirmed
- ✅ Payment required before tenant access
- ✅ Abandonment after verification preserves session
- ✅ Can resume from payment step
- ✅ All validations fire in real-time
- ✅ Error messages are specific and actionable

### Path B
- ✅ Plan selection persists across auth
- ✅ Pricing identical regardless of entry order
- ✅ Flow state visible at each step
- ✅ Can change plan before payment

### Both Paths
- ✅ Setup wizard optional but recommended
- ✅ All copy is African context-appropriate
- ✅ Currency displays correctly per country
- ✅ Phone number formatting respects country
- ✅ Keyboard navigation works end-to-end
- ✅ Screen reader labels are accurate
- ✅ Focus indicators visible
- ✅ Contrast meets WCAG 2.1 AA

---

## Analytics & Monitoring

### Key Metrics to Track
- Conversion rate per path (A vs B)
- Drop-off points in each flow
- Email verification completion time
- Payment method distribution per country
- Average time to complete setup
- Support ticket volume per flow step

### Instrumentation Points
1. Signup initiated
2. Email verification sent
3. Email verified
4. Plan selected
5. Payment initiated
6. Payment completed
7. Setup wizard started
8. Setup wizard completed
9. First login to dashboard
