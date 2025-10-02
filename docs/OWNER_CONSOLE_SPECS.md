# Owner Console — Module Specifications

## Access & Security

### Route
`/owner` (role-gated, not discoverable)

### Authentication
- Requires `OWNER` or `VENDOR` role in `user_roles` table
- TOTP re-authentication required for sensitive actions:
  - Suspend/delete organization
  - Apply price changes
  - Access billing data
  - Export user data
  - Edit plan templates

### Future Migration
- Bind to dedicated domain: `owner.schoolhub.africa`
- Separate deployment with enhanced monitoring
- No visible links from tenant applications

### Security Measures
- Failed login attempts: Rate-limited (5 attempts → 15min lockout)
- Alert on failed access: Email + Slack notification
- All actions audited: `owner_audit_log` table
  - who (user_id)
  - when (timestamp)
  - what (action_type, entity_type, entity_id)
  - diff (before/after JSON)
  - IP address & user agent

---

## Module 1: Organizations

### Purpose
Create and manage organizations (multi-school entities)

### List View
**Columns**:
- Organization Name
- Billing Contact Email
- Billing Contact Phone
- Currency (from country)
- # Schools (count)
- Status (Active, Suspended, Churned)
- Plan (current plan_instances)
- MRR (monthly recurring revenue)
- Created Date
- Actions

**Filters**:
- Status
- Currency
- Plan tier
- Created date range
- MRR range

**Search**: By name, email, phone

**Bulk Actions**:
- Export to CSV
- Send announcement

### Create Organization Dialog
**Fields**:
- Organization Name (required)
- Primary Contact Name (required)
- Billing Email (required, validated)
- Billing Phone (required, E.164)
- Currency (from country preset)
- Country (dropdown, affects currency/presets)
- Notes (optional, internal only)

**Actions**:
- "Create Organization"
- On success → redirect to Org detail page

### Organization Detail Page
**Tabs**:
1. **Overview**
   - Basic info (editable)
   - Contact details
   - Billing preferences
   - Status & lifecycle

2. **Schools** (Tenants)
   - List of schools under org
   - Add new school
   - School-level metrics
   - Per-school seat usage

3. **Subscription**
   - Current plan details
   - Billing history
   - Usage trends
   - Upgrade/downgrade actions

4. **Invoices**
   - Consolidated invoices (one per org)
   - Line items per school visible
   - Payment status
   - Download PDF

5. **Support**
   - Ticket history
   - SLA compliance
   - Escalation status

6. **Activity Log**
   - All changes to org
   - Audit trail

**Actions**:
- Edit organization
- Suspend organization (confirm dialog)
- Delete organization (requires TOTP, moves to "deleted" status, 30-day retention)

---

## Module 2: Schools (Tenants)

### Purpose
Manage individual school instances within organizations

### List View
**Columns**:
- School Name
- Organization
- Principal Name/Email
- Institution Level
- # Students (current)
- # Staff (current)
- Plan Tier
- Status
- Created Date
- Actions

**Filters**:
- Organization
- Status
- Institution Level
- Plan tier
- Student count range

**Search**: By school name, principal email

### Create School Dialog
**Fields**:
- Organization (dropdown, required)
- School Name (required)
- Institution Level (Primary/Secondary/TVET/University)
- Principal Name (required)
- Principal Email (required, will create invite)
- Country (from org or override)
- Timezone (auto from country, editable)

**Actions**:
- "Create School & Send Invite"
- Creates tenant_id, school_id
- Creates profile for principal (awaiting verification)
- Sends principal invite email

### School Detail Page
**Similar to Org, but school-scoped**:
- Overview
- Users (staff, students, parents)
- Usage (seats, storage, API calls, messaging)
- Billing (school's portion of org invoice)
- Support tickets
- Activity log

**Actions**:
- Edit school
- Suspend school (blocks all logins)
- Transfer principal (initiate ownership change)

---

## Module 3: Plan Templates

### Purpose
Define and version subscription plan blueprints

### List View
**Columns**:
- Plan Name
- Tier (Free/Bronze/Silver/Gold/Platinum)
- Version
- Status (Draft/Active/Archived)
- Monthly Price (in base currency, e.g., KES)
- Annual Price
- # Active Instances
- Last Modified
- Actions

**Filters**:
- Status
- Tier

**Actions**:
- "Create New Template"
- Clone template
- Archive template

### Create/Edit Template Form
**Sections**:

1. **Basic Info**
   - Name (e.g., "Silver Plan")
   - Tier (dropdown)
   - Version (auto-increment on edit)
   - Status (Draft/Active)
   - Description (markdown)

2. **Features** (checkboxes from `feature_catalog`)
   - Core Features (always enabled)
     - Student Management
     - Attendance Tracking
     - Grading System
   - Optional Features
     - Advanced Reports
     - SMS Alerts
     - WhatsApp Notifications
     - Parent Portal
     - API Access
     - Custom Branding
     - SSO
     - Data Residency Options

3. **Parameters** (from `parameter_catalog`)
   - max_students (numeric)
   - max_staff (numeric)
   - sms_credits_monthly (numeric)
   - whatsapp_credits_monthly (numeric)
   - storage_gb (numeric)
   - api_calls_monthly (numeric)

4. **Pricing**
   - Base Monthly Price (KES)
   - Annual Price (or % discount)
   - Per-seat pricing (if applicable)
   - Custom rules (if any)

**Validation**:
- Version cannot be reused
- Active templates must have all required fields
- Price must be ≥ 0

**Actions**:
- "Save as Draft"
- "Publish" (sets status to Active)
- "Archive" (only if no active instances)

**Versioning**:
- Editing active template → creates new version
- Existing instances remain on old version until explicitly upgraded
- Version history visible

---

## Module 4: Custom Plan Builder

### Purpose
Build custom plans for specific organizations with flexible pricing

### Interface
**Left Panel: Configuration**

1. **Features Selection**
   - Grouped by category (Core, Advanced, Enterprise)
   - Checkboxes with descriptions
   - Dependencies auto-enable (e.g., API Access requires Advanced Reports)

2. **Parameters**
   - Sliders with tier indicators:
     - Students: 50 → 10,000+
     - Staff: 5 → 500+
     - SMS: 0 → 50,000/mo
     - WhatsApp: 0 → 20,000/mo
     - Storage: 5GB → 1TB
     - API calls: 0 → 1M/mo

3. **Add-ons**
   - Dedicated support hours
   - Custom integrations
   - Training sessions
   - Data migration assistance
   - Audit & compliance reports

4. **Business Rules**
   - Billing Cadence: Monthly / Annual
   - Institution Level: affects base multiplier
   - # Schools: discount applied to seats only

**Right Panel: Live Pricing**
- Base feature costs (itemized)
- Parameter tier costs (itemized)
- Add-on costs
- Institution level multiplier
- Multi-school discount (if applicable)
- Annual discount (if applicable)
- **Total Monthly Price**
- **Total Annual Price**

**Bottom Actions**:
- "Save as Template" (creates plan_templates record)
- "Apply to Organization" (creates plan_instances)
- "Generate Quote PDF"

### Pricing Calculation Logic
```javascript
baseFeatureCost = sum(selected features' base_price)
parameterCost = sum(parameter tier prices from pricing_rules)
addonCost = sum(selected addons' price)

subtotal = baseFeatureCost + parameterCost + addonCost

// Apply institution level multiplier
institutionMultiplier = {
  'Primary': 1.0,
  'Secondary': 1.2,
  'TVET': 1.3,
  'University': 1.5
}
subtotalAfterLevel = subtotal * institutionMultiplier[level]

// Apply multi-school discount (to seat component only)
if (numSchools > 1) {
  seatComponent = parameterCost * (students + staff) / totalParams
  discount = seatComponent * (0.05 * (numSchools - 1)) // 5% per additional school
  subtotalAfterLevel -= discount
}

monthlyPrice = subtotalAfterLevel

// Apply annual discount
if (cadence === 'annual') {
  annualPrice = monthlyPrice * 12 * 0.85 // 15% discount
} else {
  annualPrice = monthlyPrice * 12
}
```

### Acceptance Criteria
- ✅ Prices match backend invoice generation exactly
- ✅ Discounts apply correctly and are itemized
- ✅ Dependencies enforce feature requirements
- ✅ Quote PDF includes all line items
- ✅ Saved templates can be edited (new version)

---

## Module 5: Plan Instances

### Purpose
Manage active subscriptions attached to organizations

### List View
**Columns**:
- Organization Name
- Plan Name (template)
- Version
- Status (Trial/Active/Suspended/Cancelled)
- Monthly Price
- Cadence (Monthly/Annual)
- Effective Date
- End Date (if cancelling)
- Actions

**Filters**:
- Status
- Cadence
- Effective date range

### Actions Per Instance
- "View Details" → modal with full snapshot
- "Change Plan" → select new template → proration logic
- "Suspend" → pauses billing, blocks access
- "Cancel at Renewal" → sets end_date
- "Reactivate" → removes end_date

### Proration Rules
- Mid-cycle upgrade: charge difference prorated
- Mid-cycle downgrade: credit difference prorated
- Show preview before applying

---

## Module 6: Subscription Invoices

### Purpose
View and manage all subscription billing

### List View
**Columns**:
- Invoice Number
- Organization
- Billing Period (start - end)
- Amount
- Currency
- Status (Draft/Pending/Paid/Overdue/Cancelled)
- Due Date
- Payment Method
- Actions

**Filters**:
- Status
- Date range
- Currency
- Organization

### Invoice Detail
**Sections**:
1. **Header**
   - Invoice #
   - Organization info
   - Billing contact
   - Issue date, due date
   - Status badge

2. **Line Items** (per school)
   - School Name
   - Plan tier
   - Seat count (students + staff)
   - Subtotal
   - Discounts (if any)
   - Total

3. **Summary**
   - Subtotal (all schools)
   - Multi-school discount
   - Tax (if applicable)
   - **Total Amount**

4. **Payments**
   - Payment history
   - Record new payment
   - Refund/credit options

5. **Notes**
   - Internal notes (not visible to customer)
   - Tax notes

**Actions**:
- "Download PDF"
- "Send Email" (to billing contact)
- "Record Payment"
- "Issue Refund"
- "Void Invoice"

---

## Module 7: Usage Monitoring

### Purpose
Track consumption across organizations/schools

### Dashboard
**Top-level Metrics**:
- Total Active Organizations
- Total Active Schools
- Total Students (sum across all schools)
- Total Staff (sum)
- Total MRR
- Growth % (MoM)

**Usage Breakdown**:
1. **Seats**
   - By plan tier (pie chart)
   - Trends over time (line chart)
   - Schools approaching limits (table)

2. **Messaging**
   - SMS sent (by country)
   - WhatsApp sent (by country)
   - Delivery rates
   - Failures & reasons

3. **Storage**
   - Total used (TB)
   - By school (top 10)
   - Growth rate

4. **API Calls**
   - Total calls (by endpoint)
   - Response times (P50, P95, P99)
   - Error rates

**Filters**:
- Date range
- Organization
- Plan tier

### Overage Alerts
- Schools exceeding 90% of any parameter limit
- Email + in-app notification to owner
- Auto-suggest upgrade path

---

## Module 8: Requests (Upgrades/Features)

### Purpose
Handle tenant-initiated upgrade/change requests

### List View
**Columns**:
- Organization/School
- Request Type (Upgrade Plan, Enable Feature, Add Seats)
- Current Plan
- Requested Plan/Feature
- Submitted By (Principal/Admin)
- Submitted Date
- Status (Pending/Approved/Denied/Completed)
- Actions

**Filters**:
- Status
- Request type
- Date range

### Request Detail
**Info Displayed**:
- Requester details (name, email, role)
- Current plan snapshot
- Requested changes (diff view)
- Justification (if provided)
- Pricing impact (calculated)

**Actions**:
- "Approve" → schedule change (immediate or at renewal)
  - If immediate → proration applied
  - If at renewal → queued for next billing cycle
- "Deny" → provide reason (sent to requester)
- "Request More Info" → prompt for clarification

**Approval Flow**:
1. Review request
2. Calculate pricing
3. Select effective date
4. Approve → invoice generated (if mid-cycle)
5. Notify requester
6. Apply changes to plan_instances

---

## Module 9: Feature Flags

### Purpose
Enable/disable features globally or per-plan

### List View
**Columns**:
- Feature Key
- Feature Name
- Description
- Tier Required (Free/Bronze/Silver/Gold/Platinum/Custom)
- Status (Enabled/Disabled/Beta)
- # Tenants Using
- Actions

### Toggle Feature
- Enable/disable globally
- Per-tier override
- Beta flag (opt-in for specific tenants)

### Use Cases
- Roll out new features gradually
- A/B test features
- Disable problematic features quickly

---

## Module 10: Feedback & Support

### Purpose
Manage incoming support tickets and feature requests

### List View
**Columns**:
- Ticket ID
- Type (Bug Report, Feature Request, Question, Complaint)
- Subject
- Submitted By (name, email, role, school)
- Priority (Low/Medium/High/Critical)
- Status (New/In Progress/Resolved/Closed)
- SLA Timer (time remaining to meet SLA)
- Assigned To
- Created Date
- Actions

**Filters**:
- Type
- Priority
- Status
- SLA (at risk, breached)
- Assigned to

### SLA Rules (by plan tier)
- Free: 48h email response
- Bronze: 24h email
- Silver: 12h email + priority queue
- Gold: 4h (dedicated support)
- Platinum: 1h (24/7 support)

### Ticket Detail
**Sections**:
1. **Requester Info**
   - Name, email, role
   - School/Organization
   - Plan tier

2. **Issue Details**
   - Type
   - Subject
   - Description (markdown)
   - Route (where submitted)
   - Screenshot (if attached)
   - Browser/OS (auto-captured)

3. **Activity**
   - Status changes
   - Assigned to changes
   - Internal notes
   - Customer replies

4. **Resolution**
   - Resolution notes (internal)
   - Customer response (external)
   - Related tickets

**Actions**:
- "Reply to Customer"
- "Change Status"
- "Assign To"
- "Escalate"
- "Mark as Resolved"

---

## Module 11: Analytics

### Purpose
High-level business metrics and insights

### Dashboards

#### Revenue Analytics
- MRR (Monthly Recurring Revenue)
- ARR (Annual Recurring Revenue)
- Expansion MRR (upgrades)
- Contraction MRR (downgrades)
- Churn MRR (cancellations)
- Net MRR growth rate

**Charts**:
- MRR trend (line chart, 12 months)
- Revenue by plan tier (bar chart)
- Revenue by country (map)
- Cohort retention (heatmap)

#### Customer Analytics
- Total organizations
- Total schools
- New signups (by month)
- Churn rate
- Customer lifetime value (LTV)
- Average revenue per school

**Charts**:
- Signup funnel (Path A vs B)
- Churn reasons (pie chart)
- LTV by plan tier (bar chart)

#### Usage Analytics
- Seats (students + staff) trend
- SMS/WhatsApp consumption
- Storage usage
- API usage
- Feature adoption rates

**Charts**:
- Parameter usage by plan (stacked bar)
- Feature adoption over time (line chart)

---

## Module 12: Documentation

### Purpose
Per-country messaging constraints and integration guides

### Country-Specific Guides
**For each country**:
- SMS Sender ID requirements
  - Registration process
  - Approval timeline
  - Naming constraints
  - Shortcode options (if available)
- WhatsApp Template Guidelines
  - Approval process
  - Template categories (transactional, marketing)
  - Variable rules
  - Rejection reasons
- Messaging Rates
  - SMS cost per segment
  - WhatsApp cost per conversation
  - Delivery rates

**Current Countries Documented**:
- Kenya (Safaricom, Airtel)
- Nigeria (MTN, Glo, Airtel, 9mobile)
- Ghana (MTN, Vodafone, AirtelTigo)
- Uganda (MTN, Airtel)
- South Africa (Vodacom, MTN, Cell C)
- Tanzania (Vodacom, Airtel, Tigo)
- Rwanda (MTN, Airtel)
- Zambia (MTN, Airtel, Zamtel)
- Zimbabwe (Econet, NetOne, Telecel)
- Egypt (Vodafone, Orange, Etisalat)

### Deliverability Best Practices
- DMARC/SPF/DKIM setup guide
- Email warming process
- Bounce/complaint handling
- SMS delivery optimization
- WhatsApp message best practices

### API Documentation
- Authentication
- Endpoints
- Rate limits
- Webhooks
- Error codes

---

## Audit & Compliance

### Audit Log Table
```sql
CREATE TABLE owner_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  action_type TEXT NOT NULL, -- 'create', 'update', 'delete', 'suspend', 'approve'
  entity_type TEXT NOT NULL, -- 'organization', 'school', 'plan_template', 'invoice'
  entity_id UUID NOT NULL,
  before_state JSONB,
  after_state JSONB,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### Logged Actions
- Organization create/edit/suspend/delete
- School create/edit/suspend/delete
- Plan template create/edit/archive
- Plan instance create/change/cancel
- Invoice create/edit/void
- Payment record/refund
- Feature flag toggle
- Support ticket assign/resolve
- User role changes

### Compliance Features
- Data export (GDPR)
- Data deletion (right to be forgotten)
- Access logs (who viewed what)
- Consent management (if applicable)

---

## Acceptance Criteria

### Security
- ✅ /owner route not discoverable from tenant apps
- ✅ Role enforcement (OWNER/VENDOR only)
- ✅ TOTP re-auth on sensitive actions
- ✅ Failed login rate-limiting works
- ✅ All actions audited with who/when/what/diff
- ✅ IP address logged

### Organizations
- ✅ Can create with billing contact
- ✅ Can suspend (blocks all logins)
- ✅ Multi-school discount applied correctly
- ✅ Consolidated invoice shows all schools

### Plan Management
- ✅ Templates version correctly
- ✅ Active instances remain on old version until upgraded
- ✅ Custom plan builder prices match invoices
- ✅ Proration calculations are accurate

### Invoicing
- ✅ One invoice per org per period
- ✅ Line items per school
- ✅ PDF generation works
- ✅ Payment recording updates status

### Support
- ✅ SLA timers track correctly
- ✅ Escalation works
- ✅ Customer replies thread properly

### Analytics
- ✅ MRR calculations accurate
- ✅ Churn rate reflects cancellations
- ✅ Usage metrics update in real-time
