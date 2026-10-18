# Manual Testing Checklist - BrightPath Onboarding Audit

**Date**: December 20, 2025  
**Phase**: Validation & Testing (Phase 3)  
**Tester**: _____________

> **Historical checklist / current release gate:** no production profile is
> approved and ADR-007 remains Proposed. Do not deploy or invoke hosted email,
> auth, payment, webhook or other Edge business flows from this checklist. The
> only current hosted expectation is the reviewed containment `503`; functional
> scenarios resume only under an explicitly approved release profile.

---

## Overview

This document provides a comprehensive manual testing checklist for all Phase 1 and Phase 2 implementations. Complete each test and check the box when passed.

---

## Phase 1: Email Verification Flow

### 1.1 New Signup Flow - Initial Registration

- [ ] Navigate to `/signup`
- [ ] Verify form has `First Name`, `Last Name`, and `Email` fields
- [ ] Test validation:
  - [ ] Try to submit with empty fields → Should show errors
  - [ ] Try invalid email format → Should show error
  - [ ] Try first name < 2 characters → Should show error
- [ ] Fill valid data and submit
- [ ] Verify loading state shows (spinner or "Creating Account...")
- [ ] Verify transition to email verification step

**Expected Result**: User is created and verification step is displayed

---

### 1.2 Email Verification Step

- [ ] Verify page shows "Verify Your Email" or similar heading
- [ ] Verify 6-digit code input fields are displayed
- [ ] Verify email address is shown on the page
- [ ] Test code input:
  - [ ] Type single digits → Should auto-focus next field
  - [ ] Use arrow keys to navigate between fields
  - [ ] Use backspace → Should go to previous field
  - [ ] Paste 6-digit code → Should fill all fields
- [ ] Verify "Resend Code" button exists
- [ ] Click "Resend Code":
  - [ ] Should show loading state
  - [ ] Should show cooldown timer (60 seconds)
  - [ ] Should prevent clicking during cooldown
- [ ] Check email inbox for verification code
- [ ] Enter correct 6-digit code:
  - [ ] Should auto-verify when all 6 digits entered
  - [ ] Should show success message
  - [ ] Should transition to password creation
- [ ] Test error scenarios:
  - [ ] Enter invalid code → Should show error
  - [ ] Enter expired code → Should show error message
  - [ ] Too many attempts → Should show max attempts error

**Expected Result**: Email verification completes successfully

---

### 1.3 Password Creation Step

- [ ] Verify page shows password creation fields
- [ ] Test password requirements:
  - [ ] Min 8 characters enforced
  - [ ] Must have uppercase, lowercase, number, special char
  - [ ] Password strength indicator shows weak/medium/strong
- [ ] Test password confirmation:
  - [ ] Passwords must match
  - [ ] Show error if mismatch
- [ ] Test "Show/Hide Password" toggle (if present)
- [ ] Create valid password and submit
- [ ] Verify redirect to `/onboarding/school-admin`

**Expected Result**: Password is set and user redirected to onboarding

---

### 1.4 Email Service Integration

- [ ] Do not provision/read a real provider key for this no-profile check
- [ ] Complete the exact containment deployment/orphan receipts in
      `docs/OWNER_ACTIONS.md`
- [ ] Confirm a non-effectful hosted request returns
      `503 EDGE_RELEASE_AUTHORITY_UNAVAILABLE` without handler CORS headers
- [ ] Confirm provider logs contain no email attempt caused by that request

**Expected Result**: No email handler or provider is invoked. Delivery testing
is pending an accepted ADR-007 envelope and owner-approved profile.

---

## Phase 1: End User Onboarding

### 2.1 Activation Step

- [ ] Navigate to `/onboarding/end-user`
- [ ] Verify "Verify your account" or "Activation" step shows
- [ ] Enter email address
- [ ] Click "Send Verification Code"
- [ ] Verify OTP input appears (6 digits)
- [ ] Enter code and verify
- [ ] Proceed to next step

**Expected Result**: Activation completes successfully

---

### 2.2 Identity Step

- [ ] Password creation form appears
- [ ] Set password with MFA option
- [ ] Verify password requirements enforced
- [ ] Submit and proceed

**Expected Result**: Identity setup completes

---

### 2.3 Profile Step

- [ ] Fill profile basics (name, photo, bio)
- [ ] Test required field validation
- [ ] Submit and proceed

**Expected Result**: Profile created

---

### 2.4 Consent Step ✨ (NEW)

- [ ] Verify 4 checkboxes appear:
  - [ ] Terms and Conditions (required)
  - [ ] Privacy Policy (required)  
  - [ ] Data Processing (required)
  - [ ] Communications Opt-in (optional)
- [ ] Verify links to `/terms` and `/privacy` work
- [ ] Try to submit without checking required boxes → Should show errors
- [ ] Check all required boxes
- [ ] Verify optional communications can be unchecked
- [ ] Submit successfully
- [ ] Verify consents saved in database (check `profiles.consents`)

**Expected Result**: Consent preferences are recorded

---

### 2.5 Preferences Step

- [ ] Notification preferences displayed
- [ ] Accessibility options displayed
-[ ] Verify step is skippable
- [ ] Skip or complete step

**Expected Result**: Preferences configured or skipped

---

### 2.6 Tour Step

- [ ] Platform tour displays
- [ ] Navigation works (Next/Previous)
- [ ] Verify step is skippable
- [ ] Complete or skip tour
- [ ] Verify redirect to `/dashboard`

**Expected Result**: Onboarding completes, redirect to dashboard

---

## Phase 2: Enhanced OrgBasicsStep

### 3.1 Basic Fields (Existing)

- [ ] Navigate to `/onboarding/school-admin`
- [ ] Verify existing fields:
  - [ ] Organization Name (required)
  - [ ] Country (required dropdown with presets)
  - [ ] Timezone (required)
  - [ ] Locale/Language (required)

---

### 3.2 Contact Information Section ✨ (NEW)

- [ ] Verify "Contact Information" section exists
- [ ] Test all fields:
  - [ ] Physical Address (textarea, 3 rows)
  - [ ] City / Town (text input)
  - [ ] Postal Code (text input)
  - [ ] Phone Number (with E.164 hint)
    - [ ] Test valid: `+254722123456` → Should accept
    - [ ] Test invalid: `123` → Should show error
    - [ ] Verify helper text shows country code example
  - [ ] School Email (email input)
    - [ ] Test valid email
    - [ ] Test invalid → Should show error
  - [ ] Website (URL input)
    - [ ] Test valid: `https://www.school.edu`
    - [ ] Test invalid: `not-a-url` → Should show error

**Expected Result**: All contact fields validate correctly

---

### 3.3 School Characteristics Section ✨ (NEW)

- [ ] Verify "School Characteristics" section exists
- [ ] Test Curriculum dropdown:
  - [ ] Click dropdown
  - [ ] Verify 13 African curricula options visible:
    - [ ] KCSE (Kenya)
    - [ ] KCPE (Kenya)
    - [ ] CBC (Kenya)
    - [ ] IGCSE
    - [ ] IB
    - [ ] Cambridge
    - [ ] American
    - [ ] British
    - [ ] French
    - [ ] WAEC
    - [ ] NECO
    - [ ] ZIMSEC
    - [ ] Other / Mixed
  - [ ] Select an option
- [ ] Test Boarding Type dropdown:
  - [ ] Day School Only
  - [ ] Boarding School Only
  - [ ] Day & Boarding
  - [ ] Select an option
- [ ] Test Gender dropdown:
  - [ ] Co-Educational (Mixed)
  - [ ] Boys Only
  - [ ] Girls Only
  - [ ] Select an option
- [ ] Test Student Capacity:
  - [ ] Enter negative number → Should show error
  - [ ] Enter 0 → Should validate
  - [ ] Enter very large number (e.g., 100000) → Should show warning
  - [ ] Enter valid number (e.g., 1500)
  - [ ] Verify helper text about max capacity

**Expected Result**: All school characteristics can be configured

---

### 3.4 Additional Information Section ✨ (NEW)

- [ ] Verify "Additional Information" section exists
- [ ] Test Principal/Head Teacher Name:
  - [ ] Enter name (e.g., "Dr. Jane Smith")
- [ ] Test Year Established:
  - [ ] Enter year before 1800 → Should show error
  - [ ] Enter future year → Should show error  
  - [ ] Enter valid year (e.g., 1995)

**Expected Result**: Additional fields work correctly

---

### 3.5 Form Submission & Data Persistence

- [ ] Fill ALL fields with valid data
- [ ] Click Continue/Submit
- [ ] Verify loading state appears
- [ ] Verify data saves successfully
- [ ] Check database:
  - [ ] `organizations` table has all new fields populated
  - [ ] `settings` JSON contains curriculum, boarding_type, gender, capacity
- [ ] Navigate back to step (if possible)
- [ ] Verify data persists (fields still filled)

**Expected Result**: All data saves correctly to database

---

### 3.6 Responsive Design

- [ ] Test on desktop (1920x1080)
  - [ ] All sections visible
  - [ ] Forms laid out in 2 columns where applicable
- [ ] Test on tablet (768x1024)
  - [ ] Grid adapts to single column
  - [ ] All fields accessible
- [ ] Test on mobile (375x667)
  - [ ] Single column layout
  - [ ] All fields usable
  - [ ] No horizontal scroll

**Expected Result**: Form is fully responsive

---

## Phase 2: Enhanced IntegrationsStep

### 4.1 Existing Integrations

- [ ] Navigate to integrations step (skip through onboarding if needed)
- [ ] Verify all tabs visible:
  - [ ] M-Pesa (existing)
  - [ ] SMS (existing)
  - [ ] WhatsApp (existing)
  - [ ] Email (existing)
  - [ ] Stripe (existing)
  - [ ] Bank Transfer (existing)

---

### 4.2 Airtel Money Integration ✨ (NEW)

- [ ] Click "Airtel" tab
- [  ] Verify "Airtel Money Integration" heading
- [ ] Verify availability info shows African countries
- [ ] Check fields:
  - [ ] Environment selector (Sandbox/Production)
  - [ ] Merchant ID (required)
  - [ ] API Key (required, password type)
  - [ ] API Secret (required, password type)
- [ ] Verify link to `developers.airtel.africa` exists
- [ ] Fill all fields
- [ ] Click "Test Connection" → Should show loading, then result
- [ ] Click "Save Configuration"
- [ ] Verify success message
- [ ] Check database: `integrations` table has Airtel Money entry

**Expected Result**: Airtel Money can be configured

---

### 4.3 MTN MoMo Integration ✨ (NEW)

- [ ] Click "MTN" tab
- [ ] Verify "MTN Mobile Money Integration" heading
- [ ] Verify availability info shows African countries  
- [ ] Check fields:
  - [ ] Environment selector (Sandbox/Production)
  - [ ] Product selector (Collection/Disbursement/Remittance)
  - [ ] Subscription Key (required)
  - [ ] API User UUID (required)
  - [ ] API Key (required)
- [ ] Verify helper text about "Collection for fee payments"
- [ ] Verify link to `momodeveloper.mtn.com`
- [ ] Fill all fields
- [ ] Click "Test Connection"
- [ ] Click "Save Configuration"
- [ ] Verify saved in database

**Expected Result**: MTN MoMo can be configured

---

### 4.4 Flutterwave/Paystack Integration ✨ (NEW)

- [ ] Click "Flutterwave/P" tab
- [ ] Verify "African Payment Gateways" heading
- [ ] Verify sub-tabs: Flutterwave | Paystack

#### Flutterwave Sub-tab:
- [ ] Verify active by default
- [ ] Verify availability info (30+ countries)
- [ ] Check fields:
  - [ ] Environment (Test/Live)
  - [ ] Public Key (starts with FLWPUBK-)
  - [ ] Secret Key (password, starts with FLWSECK-)
  - [ ] Encryption Key (password)
- [ ] Verify link to Flutterwave signup
- [ ] Fill fields and test connection
- [ ] Save configuration

#### Paystack Sub-tab:
- [ ] Click "Paystack" tab
- [ ] Verify availability info (Nigeria, Ghana, SA, Kenya)
- [ ] Check fields:
  - [ ] Environment (Test/Live)
  - [ ] Public Key (pk_test_...)
  - [ ] Secret Key (sk_test_...)
- [ ] Verify link to Paystack signup
- [ ] Fill fields and test connection
- [ ] Save configuration

**Expected Result**: Both Flutterwave and Paystack can be configured

---

### 4.5 Integration Status & Navigation

- [ ] Verify completion badges show at top
- [ ] Complete 1+ integrations
- [ ] Verify badge updates (checkmark appears)
- [ ] Verify progress count shows (e.g., "2 of 9 integrations configured")
- [ ] Test "Skip for Now" button
- [ ] Test "Continue" button
- [ ] Verify either action moves to next step

**Expected Result**: Integration tracking works correctly

---

### 4.6 Responsive Integration Tabs

- [ ] Test on desktop
  - [ ] All tabs visible in 2 rows
  - [ ] Payment gateways in first row (5 tabs)
  - [ ] Communications in second row (4 tabs)
- [ ] Test on mobile
  - [ ] Tabs wrap properly
  - [ ] Text is readable (text-xs)
  - [ ] All tabs accessible

**Expected Result**: Responsive layout works

---

## Database Validation

### 5.1 Run Schema Validation Script

```bash
node scripts/validate-schema.js
```

- [ ] All tests pass
- [ ] `email_verification_codes` table exists
- [ ] `profiles.email_verified` column exists
- [ ] `organizations` has all new columns
- [ ] `integrations` table exists
- [ ] RPC functions exist:
  - [ ] `generate_verification_code`
  - [ ] `verify_email_code`
  - [ ] `resend_verification_code`

**Expected Result**: All schema validation tests pass

---

## E2E Test Execution

### 6.1 Run E2E Tests

```bash
npm run test:e2e
```

- [ ] Email verification tests pass
- [ ] OrgBasicsStep enhanced tests pass
- [ ] Integrations African gateways tests pass
- [ ] End user onboarding tests pass

**Expected Result**: All E2E tests pass

---

## Security & Performance

### 7.1 Security Checks

- [ ] RLS policies enabled on `email_verification_codes`
- [ ] Users can only access their own codes
- [ ] Direct INSERT/UPDATE/DELETE prevented on verification codes
- [ ] Attempt limiting works (max 10 attempts)
- [ ] Rate limiting works (60-second cooldown)
- [ ] Code expiration works (24 hours)
- [ ] API keys stored as password type (not visible)
- [ ] Consents saved with timestamps

**Expected Result**: Security measures are functional

---

### 7.2 Performance Checks

- [ ] Page load time < 3 seconds
- [ ] Form submission < 1 second
- [ ] Email delivery < 30 seconds
- [ ] Database queries optimized (check logs)
- [ ] No console errors in browser
- [ ] No memory leaks (check Chrome DevTools)

**Expected Result**: Performance is acceptable

---

## Sign-Off

**Tester Name**: _____________  
**Date**: _____________  
**Total Tests**: ___ / ___  
**Pass Rate**: ___%

**Issues Found**: 

1. ___________________________________
2. ___________________________________
3. ___________________________________

**Overall Status**: ☐ PASS  ☐ FAIL  ☐ PASS WITH ISSUES

---

## Notes

Use this space for additional observations:

```

```
