# Phase 1 Rollout Plan

## Overview
This document outlines the progressive rollout strategy for Phase 1 features, including flag enablement order, smoke tests, and rollback procedures.

## Flag Enablement Order

Enable one flag at a time, verify functionality, then proceed to the next.

### 1. `entitlements_v1` ✅ Enable First
**Purpose:** Plan-based feature gating and limits enforcement

**What's Wired:**
- API middleware checks (`EntitlementsMiddleware`)
- UI guards (`PlanGate`, `useEntitlements`)
- Navigation menu filtering
- Bulk operation limits
- ENTITLEMENT_REQUIRED error responses

**Smoke Tests:**
1. Downgrade school to Free plan
   - ✅ Only assignments visible
   - ✅ Attendance, Parent Portal, Analytics hidden
   - ✅ Student limit enforced (200 max)
2. Upgrade to Basic plan
   - ✅ Attendance unlocks immediately
   - ✅ Parent Portal becomes visible
   - ✅ Student limit increases (500 max)
3. Upgrade to Standard/Advanced
   - ✅ Analytics unlocks
   - ✅ WhatsApp messaging available
   - ✅ Custom reports accessible

**Acceptance Criteria:**
- ✅ UI never shows out-of-plan actions (buttons, menu items hidden)
- ✅ API returns 403 with `ENTITLEMENT_REQUIRED:feature_key`
- ✅ Audit log records plan changes with timestamp
- ✅ No re-login required for plan changes to take effect
- ✅ Overrides work (tenant_feature_overrides table)

---

### 2. `otp_signup` 🔄 Enable Second
**Purpose:** Phone-based authentication with OTP verification

**What's Wired:**
- Signup flow: Phone (required) + Email (optional)
- OTP verification via Africa's Talking / Infobip
- Legacy email login ("Continue with email" option)
- Step-up verification for sensitive actions

**Smoke Tests:**
1. New user signup
   - ✅ Phone field required
   - ✅ OTP sent and verified successfully
   - ✅ Account created with verified phone
   - ✅ Can proceed to onboarding
2. Legacy email user
   - ✅ "Continue with email" link works
   - ✅ Existing email/password login unaffected
3. Step-up verification
   - ✅ Plan upgrade triggers phone verification gate
   - ✅ Payment connector edit requires verified phone
   - ✅ Institution creation gated by phone verification

**Acceptance Criteria:**
- ✅ Unverified users blocked at onboarding step 1
- ✅ Sensitive actions require verified phone
- ✅ OTP expires after 10 minutes
- ✅ Max 3 verification attempts per code
- ✅ Provider fallback works (Africa's Talking → Infobip)

---

### 3. `networks_flow` 🔄 Enable Third
**Purpose:** Group Owner capabilities for managing multiple schools

**What's Wired:**
- Network creation wizard (4 steps)
- Institution assignment interface
- Principal invitation system
- Per-school plan assignment
- Centralized billing dashboard (mock)

**Smoke Tests:**
1. Network creation
   - ✅ Create network with name, description, currency
   - ✅ Add School A and School B
   - ✅ Invite principals via email
   - ✅ Principals receive invites and accept
2. Network management
   - ✅ Network dashboard shows all schools
   - ✅ Per-school plan status visible
   - ✅ Centralized invoice shows breakdown
3. Principal experience
   - ✅ Principal accepts invite
   - ✅ Lands in school setup wizard
   - ✅ Cannot see network-level billing

**Acceptance Criteria:**
- ✅ Group Owner sees Network Dashboard with schools list
- ✅ Principals isolated to their school only
- ✅ Network billing roll-up (mocked for Phase 1)
- ✅ Audit logs for network + institution creation
- ✅ `network_id` properly set on tenants

---

### 4. `platform_console` 🔄 Enable Fourth
**Purpose:** Platform admin interface for system-wide management

**What's Wired:**
- Platform Console at `/platform/*`
- Tenant Directory (view all tenants)
- Feature Flags manager (toggle flags live)
- Plans/Entitlements editor
- Webhook Health dashboard (stub)

**Smoke Tests:**
1. Platform admin access
   - ✅ Only platform_admin role can access `/platform/*`
   - ✅ Regular users redirected to home
2. Feature flag toggle
   - ✅ Toggle `entitlements_v1` OFF → features re-enable
   - ✅ Toggle `entitlements_v1` ON → gating enforced
   - ✅ UI reacts immediately (no page refresh)
3. No PII exposure
   - ✅ No student names/grades visible
   - ✅ No invoice details accessible
   - ✅ Only aggregate metrics shown

**Acceptance Criteria:**
- ✅ All pages server-side gated by `platform_admin` role
- ✅ Audit logs for flag changes (who, when, what)
- ✅ Audit logs for plan edits
- ✅ Network tab shows no school PII in API calls
- ✅ Usage aggregates query platform schema only

---

### 5. `payments_skeleton` 🔄 Enable Fifth
**Purpose:** Payment provider abstraction with multi-rail support

**What's Wired:**
- Provider interfaces: MPesa, MTN MoMo, Airtel Money, Card, Bank
- Initiate/status/refund methods (stubs)
- Secrets management (masked)
- Role gating: Finance Admin + Principal only

**Smoke Tests:**
1. Connect provider
   - ✅ Select M-Pesa from list
   - ✅ Enter credentials (masked after save)
   - ✅ Test connection returns success
2. Mock payment flow
   - ✅ Initiate payment returns `pending` status
   - ✅ Status check flips to `success`
   - ✅ External ref saved to invoice
3. Role enforcement
   - ✅ Teachers cannot access payment settings
   - ✅ Finance Admin can view/edit connectors
   - ✅ Secrets masked for Finance Admin (except at creation)

**Acceptance Criteria:**
- ✅ Idempotent initiate calls (same ref doesn't duplicate)
- ✅ Unique external_ref saved per transaction
- ✅ Audit logs for connector add/edit/delete
- ✅ Secrets encrypted in DB
- ✅ Role check enforced server-side

---

### 6. `consents_enforcement` 🔄 Enable Sixth
**Purpose:** Require opt-in before sending messages per channel

**What's Wired:**
- Consent checks before sends (SMS, WhatsApp, Email)
- Channel fallback logic (WhatsApp → SMS → Email)
- Consent management UI in settings
- Bulk consent checks for broadcasts

**Smoke Tests:**
1. No consent = no send
   - ✅ Parent without WhatsApp consent
   - ✅ WhatsApp send blocked
   - ✅ Fallback to SMS (if consented)
2. Consent management
   - ✅ User grants WhatsApp consent
   - ✅ Immediate effect (no delay)
   - ✅ User revokes consent
   - ✅ WhatsApp sends blocked
3. Broadcast fallback
   - ✅ 50 parents: 30 WhatsApp, 15 SMS, 5 Email
   - ✅ Correct channel used per recipient

**Acceptance Criteria:**
- ✅ No outbound message without explicit channel consent
- ✅ Consent timestamp + source stored
- ✅ Bulk checks efficient (single query per channel)
- ✅ Fallback order: WhatsApp → SMS → Email → In-App
- ✅ Audit logs for consent changes

---

### 7. `per_schema_isolation` ⏳ Keep OFF Until Migration Day
**Purpose:** New tenants use dedicated schemas immediately

**When to Enable:**
- After Migrator CLI tested
- After sample tenant successfully migrated
- After all Phase 1 flags stable

**What Happens:**
- New signups create `school_{uuid}` schema
- Existing tenants remain in `public` schema
- Repository layer routes queries correctly

---

## E2E Test Slices

### Entitlements E2E
```
1. Login as Admin
2. Go to Settings → Subscription
3. Downgrade to Free
4. Verify: Attendance hidden in nav
5. Try to access /attendance → redirect to upgrade page
6. Upgrade to Basic
7. Verify: Attendance visible and accessible
8. Check audit log for plan changes
```

### OTP E2E
```
1. Go to /school-admin/signup
2. Enter phone number (no email)
3. Click "Send OTP"
4. Enter code "123456" (mock)
5. Verify: Account created
6. Complete onboarding
7. Try to edit payment connector
8. Verify: Phone verification gate appears
```

### Networks E2E
```
1. Login as Group Owner
2. Navigate to /platform/networks/create
3. Create network "Demo Network"
4. Add School A and School B
5. Invite principal@schoola.com
6. Principal accepts invite (new tab)
7. Verify: Principal lands in setup wizard
8. Verify: Network dashboard shows 2 schools
```

### Platform Console E2E
```
1. Login as platform_admin
2. Navigate to /platform/flags
3. Toggle entitlements_v1 OFF
4. Open new tab as school admin
5. Verify: All features visible (no gating)
6. Toggle entitlements_v1 ON
7. Refresh school admin tab
8. Verify: Free plan features gated
9. Check audit log for flag change
```

### Payments E2E
```
1. Login as Finance Admin
2. Go to Settings → Payment Connectors
3. Click "Add M-Pesa"
4. Enter credentials
5. Save (credentials masked)
6. Create invoice for student
7. Click "Pay with M-Pesa"
8. Verify: Status shows "Pending"
9. Mock webhook callback
10. Verify: Status flips to "Paid"
```

### Consents E2E
```
1. Login as Parent
2. Go to Settings → Communication Preferences
3. Opt-in to WhatsApp
4. Login as Teacher
5. Send announcement to class
6. Verify: WhatsApp message queued for parent
7. Parent revokes WhatsApp consent
8. Teacher sends another announcement
9. Verify: Falls back to SMS (if consented)
```

---

## Rollback Plan

### Emergency Rollback (Immediate)
If critical issue discovered:
1. Set env vars to override flags:
   ```
   VITE_FF_ENTITLEMENTS_V1=false
   VITE_FF_OTP_SIGNUP=false
   VITE_FF_NETWORKS_FLOW=false
   VITE_FF_PLATFORM_CONSOLE=false
   VITE_FF_PAYMENTS_SKELETON=false
   VITE_FF_CONSENTS_ENFORCEMENT=false
   ```
2. Clear feature flag cache via Platform Console
3. Behavior reverts to legacy immediately

### Progressive Rollback
If specific feature has issues:
1. Disable single flag via Platform Console
2. Verify issue resolved
3. Review logs for root cause
4. Fix and re-enable

### Data Rollback
- Keep `tenant_id` columns until migration complete
- OTP path falls back to legacy email for existing users
- New tenants in dedicated schemas can be dropped if needed
- No data loss for existing tenants (still in `public` schema)

---

## Monitoring & Alerts

### Key Metrics
- Feature flag toggle frequency
- Plan change events per day
- OTP success rate
- Payment initiation → success rate
- Consent opt-in/opt-out trends
- API 403 errors (entitlement blocks)

### Alert Thresholds
- OTP success rate < 80% → Check providers
- Payment success rate < 90% → Review connectors
- Consent opt-out spike > 20% → Review messaging templates
- 403 errors > 100/hour → Plan limits too restrictive

---

## Seed Data for Testing

### Platform Admin
```sql
INSERT INTO platform.platform_admins (user_id, is_active)
VALUES ('<admin-user-id>', true);
```

### Demo Network
```sql
-- 1 network with 2 schools
INSERT INTO networks (name, currency) VALUES ('Demo Network', 'USD');
-- Link to network_id in tenants
```

### Sample Plans
Already seeded in `platform.plan_catalog`:
- Free, Basic, Standard, Advanced (standalone)
- Starter, Growth, Enterprise (group)

### Mock Connector
```sql
INSERT INTO payment_gateways (tenant_id, provider, config, is_active)
VALUES ('<tenant-id>', 'mpesa', '{"mock": true}', true);
```

---

## Go-Live Checklist

### Pre-Rollout
- [ ] All migrations run successfully
- [ ] Feature flags seeded (all OFF by default)
- [ ] Platform admin role assigned
- [ ] Demo network + institutions created
- [ ] Smoke tests passed locally

### During Rollout
- [ ] Enable `entitlements_v1` → verify → proceed
- [ ] Enable `otp_signup` → verify → proceed
- [ ] Enable `networks_flow` → verify → proceed
- [ ] Enable `platform_console` → verify → proceed
- [ ] Enable `payments_skeleton` → verify → proceed
- [ ] Enable `consents_enforcement` → verify → proceed
- [ ] Monitor error logs for 24 hours per flag

### Post-Rollout
- [ ] All E2E slices tested in production
- [ ] Audit logs reviewed
- [ ] No PII exposure confirmed
- [ ] Rollback plan tested (toggle flags OFF)
- [ ] Documentation updated with learnings

---

**Last Updated:** 2025-01-15  
**Status:** Ready for progressive rollout
