# Implementation Roadmap
*Prioritized plan to align with production-grade specification*

## 🚀 Phase 1: Critical Fixes (Days 1-3)

### ✅ 1.1 Environment Variables (COMPLETED)
- Added fallbacks in `vite.config.ts`
- System now loads without blank page

### 🔧 1.2 Owner Role Implementation (IN PROGRESS)
**Why Critical**: Spec requires "Owner (Network)" role for group management

**Changes Needed**:
```sql
-- Add "owner" to app_role enum
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'owner';

-- Update org_role to include owner
ALTER TYPE org_role ADD VALUE IF NOT EXISTS 'owner';

-- Create default permissions for owner role
-- Owner has full access to their organization and all child tenants
```

**UI Components**:
- Owner Console landing page
- Organization selector
- Tenant/school management interface
- Billing dashboard
- Policy template manager

**Estimated Time**: 2 days

### 🔒 1.3 MFA Enforcement for Admins
**Spec Requirement**: "Forced MFA for admins (email/OTP)"

**Implementation**:
- Add `mfa_enabled` boolean to profiles
- Create MFA setup wizard
- Enforce at login for admin/principal/owner roles
- Add TOTP support via Supabase Auth

**Estimated Time**: 1 day

### 🎯 1.4 Plan Gating Audit
**Issue**: `usePlanFeatures()` exists but not consistently enforced

**Action Items**:
1. Audit all feature pages
2. Add `<UsageGate>` wrappers where missing
3. Test each tier's restrictions
4. Document gating locations

**Estimated Time**: 1 day

---

## 📋 Phase 2: Core Feature Gaps (Week 2)

### 🏢 2.1 Owner Console UI
**Components to Build**:
1. `/owner` - Dashboard with KPIs across institutions
2. `/owner/institutions` - Manage child schools
3. `/owner/billing` - Centralized billing view
4. `/owner/plans` - Assign plans to institutions
5. `/owner/analytics` - Cross-school anonymized reports
6. `/owner/policies` - Create and distribute templates

**Features**:
- Add new institution wizard
- Plan assignment interface
- Roll-up analytics (attendance %, fee collection %, etc.)
- Policy template CRUD

**Estimated Time**: 3 days

### 🔢 2.2 Admission Number Configuration
**Database**:
```sql
CREATE TABLE admission_number_formats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  format_pattern text NOT NULL, -- e.g., "{YEAR}-{LEVEL}-{COUNTER:4}"
  counter_start integer DEFAULT 1,
  counter_current integer DEFAULT 1,
  level_prefix jsonb, -- {"primary": "P", "secondary": "S"}
  created_at timestamptz DEFAULT now()
);

CREATE TABLE admission_counters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  format_id uuid REFERENCES admission_number_formats(id),
  year integer NOT NULL,
  level text,
  last_number integer DEFAULT 0,
  UNIQUE(format_id, year, level)
);
```

**UI**:
- Settings page for format configuration
- Preview generator
- Counter reset options

**Estimated Time**: 2 days

### 🎨 2.3 Custom Contract Override UI
**Location**: `/settings/plans/contracts`

**Features**:
- Select tenant
- Override specific features (toggle on/off)
- Set parameter values (e.g., max_students: 500)
- Set custom pricing
- Expiration dates
- Approval workflow

**Estimated Time**: 2 days

### 📦 2.4 Offline Content Packs
**Database**:
```sql
CREATE TABLE offline_packs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  name text NOT NULL,
  description text,
  course_id uuid REFERENCES courses(id),
  department_id uuid REFERENCES departments(id),
  manifest jsonb NOT NULL, -- {files: [], version: "1.0"}
  size_bytes bigint,
  created_by uuid,
  created_at timestamptz DEFAULT now()
);
```

**Features**:
- Pack generator (compress materials into ZIP)
- Manifest.json with file list
- Download interface for students/teachers
- Background sync queue for submissions
- Offline indicator in UI

**Estimated Time**: 3 days

---

## 🌍 Phase 3: Localization & UX (Week 3)

### 🗣️ 3.1 Multilingual Support
**Stack**: react-i18next

**Languages**: English (default), Kiswahili, French

**Implementation**:
```bash
npm install react-i18next i18next
```

**Files to Create**:
- `src/i18n/config.ts`
- `public/locales/en/translation.json`
- `public/locales/sw/translation.json`
- `public/locales/fr/translation.json`

**Key Screens to Translate**:
1. Landing page
2. Auth flows
3. Dashboard
4. Fee invoices
5. Report cards
6. Announcements
7. Error messages

**Auto-translate Feature**:
- Integrate Google Translate API or similar
- Store original + translations in `announcements` table
- Let users select preferred language

**Estimated Time**: 3 days

### 🎨 3.2 Accessibility Enhancements
**Checklist**:
- [x] Semantic HTML (already done)
- [ ] Complete ARIA labels audit
- [ ] Keyboard navigation test (Tab, Enter, Esc)
- [ ] Add high-contrast mode toggle
- [ ] Screen reader testing
- [ ] Caption field for uploaded videos

**Estimated Time**: 2 days

### 📱 3.3 Mobile PWA Polish
**Tasks**:
1. Add install prompt for iOS/Android
2. Create app icons (all sizes)
3. Splash screens
4. Improve offline UI (show cached content)
5. Add "Update Available" banner

**Estimated Time**: 1 day

---

## 🔗 Phase 4: Integrations (Week 4)

### 🔐 4.1 Google SSO
**Supabase Setup**:
```typescript
// Enable Google OAuth in Supabase dashboard
// Add redirect URLs

// In Auth.tsx
const handleGoogleSignIn = async () => {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}/dashboard`,
      queryParams: {
        access_type: 'offline',
        prompt: 'consent',
      }
    }
  })
}
```

**Estimated Time**: 1 day

### 📊 4.2 CSV Import/Export Wizard
**Features**:
- Student bulk import
- Fee import
- Grade export
- Attendance export
- Field mapping UI
- Validation preview
- Error handling

**Estimated Time**: 2 days

### 📧 4.3 Enhanced Messaging
**Additional Features**:
- SMS delivery reports
- WhatsApp read receipts
- Email open tracking
- Message scheduling (already exists)
- Template variables (already exists)
- Opt-out management

**Estimated Time**: 2 days

---

## 📊 Phase 5: Analytics & Reporting (Week 5)

### 📈 5.1 Advanced Dashboards
**Owner Console Analytics**:
- Cross-school attendance trends
- Fee collection rates by institution
- Top performing schools
- Resource utilization
- Churn predictions

**Principal Dashboard**:
- Real-time KPIs
- Early warning alerts (low attendance, failed payments)
- Class performance comparison
- Teacher workload metrics

**Estimated Time**: 3 days

### 🏆 5.2 Ranking & Leaderboards
**Implementation**:
```sql
CREATE VIEW student_rankings AS
SELECT 
  s.id,
  s.admission_number,
  p.full_name,
  cs.id as class_section_id,
  AVG(g.score) as mean_score,
  RANK() OVER (PARTITION BY cs.id ORDER BY AVG(g.score) DESC) as class_rank,
  RANK() OVER (ORDER BY AVG(g.score) DESC) as school_rank
FROM students s
JOIN profiles p ON p.id = s.profile_id
JOIN enrollments e ON e.student_id = s.id
JOIN class_sections cs ON cs.id = e.class_section_id
JOIN grades g ON g.student_id = s.id
GROUP BY s.id, p.full_name, cs.id;
```

**UI Pages**:
- Class leaderboard
- Department rankings
- Subject top performers
- Improvement trends

**Estimated Time**: 2 days

### 📄 5.3 Report Cards Generator
**Features**:
- PDF generation (using react-pdf)
- Customizable templates
- Grade comments
- Attendance summary
- Fee balance
- Principal signature
- Bulk generation for entire class

**Estimated Time**: 2 days

---

## 🚀 Phase 6: Advanced Features (Weeks 6-8)

### 🔌 6.1 LTI 1.3 Integration (Phase 2)
**For Universities/Advanced Plans**

**Implementation**:
- LTI launch endpoint
- Deep linking
- Grade passback
- Rostering sync

**Estimated Time**: 1 week

### 🔐 6.2 SAML SSO (Phase 2)
**For Enterprise Plans**

**Libraries**: `@supabase/auth-helpers` + SAML provider

**Estimated Time**: 1 week

### 🤖 6.3 Automation & Workflows
**Features**:
- Automated fee reminders (already partially exists)
- Assignment due reminders
- Attendance alerts to parents
- Grade publication workflows
- Auto-escalation for overdue payments

**Estimated Time**: 1 week

---

## 🔒 Phase 7: Security & Compliance (Ongoing)

### 🛡️ 7.1 Security Hardening
- [ ] Rate limiting on auth endpoints
- [ ] IP whitelist for admin access
- [ ] Encrypt payment credentials at rest
- [ ] Add data retention policies
- [ ] Implement session timeout
- [ ] Add suspicious activity monitoring

**Estimated Time**: 1 week

### 📋 7.2 Compliance Features
**GDPR/Data Protection**:
- Data subject export tool
- Right to be forgotten (delete user data)
- Consent management interface
- Privacy notice per country
- Data processing agreements

**Audit Logging**:
- Enhance existing `activities` table
- Add IP address tracking
- Add geolocation
- Export audit logs

**Estimated Time**: 1 week

### 🔄 7.3 Backup & Disaster Recovery
**Implementation**:
- Automated daily backups (Supabase built-in)
- Point-in-time recovery documentation
- Disaster recovery runbook
- Data migration scripts
- Rollback procedures

**Estimated Time**: 3 days

---

## 📝 Phase 8: Documentation & Testing (Week 9)

### 📚 8.1 Documentation
**Admin Guides**:
- Setting up payment connectors
- Configuring admission number format
- Creating fee profiles
- Managing user roles
- Generating offline packs
- Exporting/importing data

**API Documentation**:
- OpenAPI 3.0 spec generation
- Postman collection
- Authentication guide
- Webhook integration guide

**User Guides**:
- Parent portal walkthrough
- Student app guide
- Teacher manual
- Finance officer guide

**Estimated Time**: 1 week

### 🧪 8.2 Testing
**Test Coverage**:
1. E2E tests (Playwright)
   - Signup → verify → setup flow
   - Invoice → payment → confirmation
   - Assessment creation → grading → publish
   
2. Integration tests
   - M-Pesa webhook handling
   - Email delivery
   - SMS sending
   - WhatsApp templates

3. Load tests
   - 1000 concurrent users
   - Bulk message sending
   - Report generation
   - Payment webhooks

4. Security tests
   - RLS bypass attempts
   - CSRF protection
   - XSS prevention
   - SQL injection

**Estimated Time**: 1 week

---

## 📊 Success Metrics

### Definition of Done for Each Phase

**Phase 1**: 
- ✅ Owner role functional
- ✅ MFA enforced for admins
- ✅ All features properly gated by plan

**Phase 2**:
- ✅ Owner can manage 5+ institutions from console
- ✅ Admission numbers generated per custom format
- ✅ Custom contracts configurable via UI
- ✅ Students can download and use offline packs

**Phase 3**:
- ✅ UI available in 3 languages
- ✅ Accessibility score > 90
- ✅ PWA installable on iOS and Android

**Phase 4**:
- ✅ Google SSO working
- ✅ CSV import handles 1000+ rows
- ✅ Message delivery tracking functional

**Phase 5**:
- ✅ Analytics dashboards show real-time data
- ✅ Rankings calculate correctly
- ✅ Report cards generate in < 2 seconds

**Phase 6**:
- ✅ LTI 1.3 certified
- ✅ SAML working with major IDPs
- ✅ Automation workflows executing

**Phase 7**:
- ✅ Security audit passed
- ✅ GDPR compliance verified
- ✅ Backup/restore tested

**Phase 8**:
- ✅ 80%+ test coverage
- ✅ Documentation complete
- ✅ Load tests passed (1000 users)

---

## 🎯 Quick Wins (Can be done anytime)

### Easy Fixes (< 1 day each)
1. ✅ Add "Contact Sales" button for Enterprise plan
2. Add country presets seeding script
3. Add default grading scales per country
4. Create email templates for all notification types
5. Add loading skeletons for better UX
6. Improve error messages with actionable steps
7. Add empty states with illustrations
8. Create onboarding checklist for new schools

### Medium Enhancements (1-2 days each)
1. Add dark mode toggle
2. Create admin notification center
3. Build dashboard widgets library
4. Add export to Excel for all tables
5. Create SMS balance checker
6. Add file preview for course materials
7. Implement drag-and-drop timetable builder

---

## 📞 Support & Maintenance

### Ongoing Tasks
- Monitor Supabase logs daily
- Review security alerts
- Update dependencies monthly
- Backup verification weekly
- Performance optimization quarterly
- User feedback collection & triage
- Bug fix SLA: Critical (24h), High (3 days), Medium (1 week)

### Team Structure (Recommended)
- 1 Backend Engineer (Supabase, edge functions)
- 1 Frontend Engineer (React, UI/UX)
- 1 Full-stack Engineer (Features)
- 1 QA Engineer (Testing, automation)
- 1 DevOps/SRE (Monitoring, deployments)
- 1 Product Manager (Roadmap, specs)

---

## 🎉 Launch Readiness Checklist

### Pre-Production
- [ ] All Phase 1 items complete
- [ ] Security audit passed
- [ ] Load testing completed (1000 users)
- [ ] Data backup verified
- [ ] Rollback plan documented
- [ ] Monitoring dashboards configured
- [ ] On-call rotation established

### Go-Live
- [ ] Pilot with 3 schools for 1 month
- [ ] Collect feedback and iterate
- [ ] Fix critical bugs
- [ ] Performance optimization
- [ ] User training sessions
- [ ] Support documentation ready

### Post-Launch
- [ ] Monitor error rates daily
- [ ] Weekly performance reports
- [ ] Monthly feature releases
- [ ] Quarterly major updates
- [ ] Annual security audit
- [ ] Continuous improvement cycle

---

**Current Status**: Phase 1.1 Complete ✅, Phase 1.2-1.4 In Progress
