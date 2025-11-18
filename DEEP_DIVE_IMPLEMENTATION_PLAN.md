# Deep Dive: Unimplemented Features Implementation Plan
**Date:** 2025-01-17
**Status:** Comprehensive Audit Complete
**Priority:** High - Production Readiness

---

## Executive Summary

This document provides a comprehensive plan to implement all identified unimplemented features, categorized by priority, complexity, and business impact. The audit identified **28 distinct unimplemented features** across 5 major categories.

---

## Categories Overview

1. **Critical Core Features** (5 items) - Blocking production use
2. **High Priority Features** (8 items) - Essential for full functionality
3. **Medium Priority Features** (10 items) - Important but not blocking
4. **Low Priority Features** (5 items) - Nice-to-have enhancements

---

## 1. CRITICAL CORE FEATURES (Priority: P0)

### 1.1 School Settings - Profile Management
**File:** `src/pages/admin/SchoolSettings.tsx`
**Status:** Placeholder implementation exists
**Complexity:** Medium
**Estimated Time:** 4-6 hours

**Current State:**
- Form fields exist but not connected to backend
- Save button shows success toast but doesn't persist data
- TODO comment: `// TODO: Implement actual save logic using useSchoolSettings hook`

**Implementation Steps:**
1. Create or verify `useSchoolSettings` hook exists
2. Add form state management (React Hook Form recommended)
3. Connect form fields to state
4. Implement save mutation using Supabase `schools` table
5. Add validation (Zod schema)
6. Handle errors gracefully
7. Add loading states
8. Invalidate queries on success

**Dependencies:**
- `schools` table in Supabase
- User must have `admin` or `principal` role
- `tenant_id` and `school_id` from profile

**Acceptance Criteria:**
- [ ] School name, code, address, phone, email, website can be saved
- [ ] Changes persist to database
- [ ] Form validation prevents invalid data
- [ ] Success/error toasts work correctly
- [ ] Loading states prevent double-submission

---

### 1.2 School Settings - Academic Calendar
**File:** `src/pages/admin/SchoolSettings.tsx`
**Status:** Placeholder implementation exists
**Complexity:** Medium
**Estimated Time:** 6-8 hours

**Current State:**
- Form fields for academic year and term dates exist
- Save button shows success toast but doesn't persist
- TODO comment: `// TODO: Implement actual save logic using useCreateTerm/useUpdateTerm hooks`

**Implementation Steps:**
1. Verify `useCreateTerm` and `useUpdateTerm` hooks exist (`src/hooks/useAcademicData.ts`)
2. Add form state for academic year and terms
3. Implement term creation/update logic
4. Handle term structure (3 terms per year is standard)
5. Add date validation (start < end, no overlaps)
6. Connect to `terms` and `academic_years` tables
7. Add proper error handling

**Dependencies:**
- `terms` table
- `academic_years` table
- `useAcademicData.ts` hooks

**Acceptance Criteria:**
- [ ] Academic year can be set
- [ ] Terms can be created with start/end dates
- [ ] Date validation prevents invalid ranges
- [ ] Terms persist to database
- [ ] Current term is properly marked

---

### 1.3 School Settings - Communication Channels
**File:** `src/pages/admin/SchoolSettings.tsx`
**Status:** Placeholder implementation exists
**Complexity:** Low-Medium
**Estimated Time:** 3-4 hours

**Current State:**
- Switch toggles for SMS, WhatsApp, Email exist
- Save button shows success toast but doesn't persist
- TODO comment: `// TODO: Implement actual save logic using useUpdateCommunicationSettings hook`

**Implementation Steps:**
1. Verify `useUpdateCommunicationSettings` hook exists (`src/hooks/useCommunicationPermissions.ts`)
2. Connect Switch components to form state
3. Implement save using `communication_settings` table
4. Add proper error handling

**Dependencies:**
- `communication_settings` table
- `useUpdateCommunicationSettings` hook (✅ exists)

**Acceptance Criteria:**
- [ ] SMS, WhatsApp, Email toggles save to database
- [ ] Settings persist across sessions
- [ ] Changes reflect immediately in UI

---

### 1.4 School Settings - Privacy & Consent
**File:** `src/pages/admin/SchoolSettings.tsx`
**Status:** Placeholder implementation exists
**Complexity:** Low-Medium
**Estimated Time:** 3-4 hours

**Current State:**
- Switch toggles for consent requirements exist
- Save button shows success toast but doesn't persist
- TODO comment: `// TODO: Implement actual save logic using useSecuritySettings hook`

**Implementation Steps:**
1. Verify `useSecuritySettings` hook exists (`src/hooks/useSecuritySettings.ts`)
2. Connect Switch components to form state
3. Implement save using `user_security_settings` table
4. Add proper error handling

**Dependencies:**
- `user_security_settings` table
- `useSecuritySettings` hook (✅ exists)

**Acceptance Criteria:**
- [ ] Privacy settings save to database
- [ ] Settings apply to all users in tenant
- [ ] Changes reflect immediately

---

### 1.5 School Settings - Localization
**File:** `src/pages/admin/SchoolSettings.tsx`
**Status:** Placeholder implementation exists
**Complexity:** Low
**Estimated Time:** 2-3 hours

**Current State:**
- Fields are disabled (read-only)
- Save button shows success toast but doesn't persist
- TODO comment: `// TODO: Implement actual save logic`

**Implementation Steps:**
1. Determine storage location (likely `schools` table or `tenant_settings`)
2. Enable form fields
3. Add form state management
4. Implement save logic
5. Add validation for valid timezone/locale values

**Dependencies:**
- Storage table for localization settings
- Valid timezone/locale lists

**Acceptance Criteria:**
- [ ] Language, currency, timezone, date format can be saved
- [ ] Settings persist to database
- [ ] Settings apply globally for school/tenant

---

## 2. HIGH PRIORITY FEATURES (Priority: P1)

### 2.1 M-Pesa Integration - Connection Test
**File:** `src/pages/admin/Integrations.tsx`
**Status:** Placeholder implementation exists
**Complexity:** Medium
**Estimated Time:** 4-6 hours

**Current State:**
- Button exists with loading state
- Shows success toast after 2s delay (mock)
- TODO comment: `// TODO: Implement actual M-Pesa connection test`

**Implementation Steps:**
1. Use existing `usePaymentGatewaySettings` hook (`src/hooks/usePaymentGatewaySettings.ts`)
2. Call `testMpesaConnection` method from hook
3. Handle success/error responses
4. Show appropriate feedback

**Dependencies:**
- `usePaymentGatewaySettings` hook (✅ exists)
- Edge function: `test-mpesa-connection` (verify exists)
- M-Pesa API credentials

**Acceptance Criteria:**
- [ ] Test button calls actual M-Pesa API
- [ ] Success/error states handled correctly
- [ ] User sees clear feedback
- [ ] Invalid credentials show helpful error

---

### 2.2 M-Pesa Integration - Save Configuration
**File:** `src/pages/admin/Integrations.tsx`
**Status:** Placeholder implementation exists
**Complexity:** Low-Medium
**Estimated Time:** 3-4 hours

**Current State:**
- Button exists with loading state
- Shows success toast after 500ms delay (mock)
- TODO comment: `// TODO: Implement actual save logic using integration hooks`

**Implementation Steps:**
1. Use existing `usePaymentGatewaySettings` hook
2. Connect form fields to hook state (`setMpesaSettings`)
3. Call `saveMpesaSettings` method
4. Handle success/error

**Dependencies:**
- `usePaymentGatewaySettings` hook (✅ exists)
- `mpesa_settings` table

**Acceptance Criteria:**
- [ ] M-Pesa credentials save to database
- [ ] Settings persist across sessions
- [ ] Validation prevents invalid credentials
- [ ] Success/error feedback works

---

### 2.3 API Key Regeneration
**File:** `src/pages/admin/Integrations.tsx`
**Status:** Placeholder implementation exists
**Complexity:** Medium
**Estimated Time:** 4-6 hours

**Current State:**
- Two buttons (Production/Test) exist
- Shows success toast after 1s delay (mock)
- TODO comment: `// TODO: Implement actual API key regeneration`

**Implementation Steps:**
1. Verify `useAPIKeys` hook exists (`src/hooks/useAPIKeys.ts`)
2. Implement regeneration mutation
3. Call edge function or Supabase RPC
4. Update UI with new key (masked)
5. Add confirmation dialog (destructive action)
6. Handle errors

**Dependencies:**
- `useAPIKeys` hook (✅ exists)
- Edge function or RPC for key generation
- `api_keys` table

**Acceptance Criteria:**
- [ ] Keys can be regenerated
- [ ] Confirmation dialog prevents accidental regeneration
- [ ] New keys are displayed (masked)
- [ ] Old keys are invalidated
- [ ] Audit log entry created

---

### 2.4 Department Management
**File:** `src/pages/Departments.tsx`
**Status:** Completely unimplemented (placeholder page)
**Complexity:** High
**Estimated Time:** 12-16 hours

**Current State:**
- Page shows "coming soon" message
- "Add Department" button is disabled
- No functionality exists

**Implementation Steps:**
1. Create `useDepartments` hook
2. Create `AddDepartmentDialog` component
3. Create `EditDepartmentDialog` component
4. Create `DepartmentsTable` component
5. Implement CRUD operations:
   - Create department
   - Read/list departments
   - Update department
   - Delete department (with confirmation)
6. Add validation
7. Add loading/error states
8. Connect to `departments` table

**Dependencies:**
- `departments` table in Supabase
- RLS policies for department access
- Staff assignment to departments

**Acceptance Criteria:**
- [ ] Can create new departments
- [ ] Can edit existing departments
- [ ] Can delete departments (with confirmation)
- [ ] Department list displays correctly
- [ ] Validation prevents duplicates
- [ ] Staff can be assigned to departments

---

### 2.5 Finance Reports - Export Functionality
**File:** `src/pages/finance/FinanceReports.tsx`
**Status:** Shows toast message
**Complexity:** Medium
**Estimated Time:** 6-8 hours

**Current State:**
- Button exists
- Shows toast: "Report export functionality coming soon"

**Implementation Steps:**
1. Create export function (CSV/PDF)
2. Query financial data
3. Format data for export
4. Generate file (use existing PDF generation if available)
5. Trigger download
6. Add loading state

**Dependencies:**
- Financial data queries
- PDF generation library (if PDF export)
- CSV generation utility

**Acceptance Criteria:**
- [ ] Export button generates file
- [ ] File downloads correctly
- [ ] Data is accurate and complete
- [ ] Loading state shows during generation

---

### 2.6 Finance Reports - Statement Generation
**File:** `src/pages/finance/FinanceReports.tsx`
**Status:** Shows toast message
**Complexity:** Medium-High
**Estimated Time:** 8-10 hours

**Current State:**
- Button exists
- Shows toast: "Statement generation coming soon"

**Implementation Steps:**
1. Create statement generation function
2. Query student invoices and payments
3. Calculate balances
4. Generate PDF statement
5. Optionally email to parent
6. Store statement in database
7. Add loading state

**Dependencies:**
- Invoice/payment data
- PDF generation
- Email service (optional)
- `statements` table (if storing)

**Acceptance Criteria:**
- [ ] Statements generate correctly
- [ ] PDF format is professional
- [ ] All transactions included
- [ ] Balances calculated correctly
- [ ] Can email to parents (optional)

---

### 2.7 M-Pesa Reconciliation
**File:** `src/pages/finance/PaymentsReceipts.tsx`
**Status:** Shows toast message
**Complexity:** High
**Estimated Time:** 12-16 hours

**Current State:**
- Button exists
- Shows toast: "M-Pesa reconciliation coming soon"

**Implementation Steps:**
1. Create reconciliation page
2. Fetch M-Pesa transactions (via API or webhook)
3. Match transactions to invoices
4. Create matching UI
5. Allow manual matching
6. Auto-match based on amount/phone/reference
7. Record matched payments
8. Handle unmatched transactions

**Dependencies:**
- M-Pesa API integration
- Transaction matching algorithm
- Payment recording logic
- `mpesa_transactions` table

**Acceptance Criteria:**
- [ ] Can fetch M-Pesa transactions
- [ ] Auto-matching works for clear matches
- [ ] Manual matching available
- [ ] Unmatched transactions visible
- [ ] Matched payments recorded correctly

---

### 2.8 Bank Account Integration
**File:** `src/pages/finance/BankAccounts.tsx`
**Status:** Shows toast messages
**Complexity:** Very High
**Estimated Time:** 20-30 hours

**Current State:**
- "Add Account" button shows toast
- "View" button shows toast
- "Export" button shows toast
- All functionality is placeholder

**Implementation Steps:**
1. Research bank API integration options (Plaid, Yodlee, etc.)
2. Create bank account connection flow
3. Implement OAuth flow for bank connection
4. Fetch account balances
5. Fetch transactions
6. Sync transactions periodically
7. Match transactions to invoices
8. Create account management UI
9. Add export functionality

**Dependencies:**
- Bank API provider account
- OAuth implementation
- Transaction sync service
- `bank_accounts` table
- `bank_transactions` table

**Acceptance Criteria:**
- [ ] Can connect bank accounts
- [ ] Account balances sync
- [ ] Transactions sync automatically
- [ ] Can view account details
- [ ] Can export transactions
- [ ] Security best practices followed

---

## 3. MEDIUM PRIORITY FEATURES (Priority: P2)

### 3.1 Stripe Payment Integration
**File:** `src/pages/parent/ParentFees.tsx`
**Status:** Shows toast message
**Complexity:** Medium
**Estimated Time:** 8-10 hours

**Current State:**
- Payment method selector shows "Coming Soon" badge
- Toast: "Stripe payment integration coming soon"

**Implementation Steps:**
1. Verify Stripe settings hook exists
2. Create Stripe payment intent
3. Integrate Stripe Elements
4. Handle payment confirmation
5. Record payment in database
6. Send receipt

**Dependencies:**
- Stripe account
- `usePaymentGatewaySettings` hook
- Stripe Elements library
- Edge function for payment intent

**Acceptance Criteria:**
- [ ] Stripe payment flow works
- [ ] Payments recorded correctly
- [ ] Receipts generated
- [ ] Error handling works

---

### 3.2 Additional Payment Methods
**File:** `src/components/fees/PaymentMethodSelector.tsx`
**Status:** Shows "Coming Soon" badge
**Complexity:** Medium
**Estimated Time:** 6-8 hours each

**Payment Methods:**
- Airtel Money (✅ partially implemented)
- MTN Mobile Money (✅ partially implemented)
- Bank Transfer
- Other local methods

**Implementation Steps:**
1. Complete Airtel Money integration
2. Complete MTN Mobile Money integration
3. Add bank transfer option
4. Add other local methods as needed

**Dependencies:**
- Payment provider APIs
- Payment recording logic

---

### 3.3 Import Details View
**File:** `src/pages/admin/DataTools.tsx`
**Status:** Shows toast message
**Complexity:** Low-Medium
**Estimated Time:** 4-6 hours

**Current State:**
- "View Details" button shows toast

**Implementation Steps:**
1. Create import details dialog/page
2. Show import summary
3. Show success/failure breakdown
4. Show error details
5. Allow re-import of failed rows
6. Show import history

**Dependencies:**
- Import data storage
- Error logging

**Acceptance Criteria:**
- [ ] Can view import details
- [ ] Success/failure counts shown
- [ ] Error details visible
- [ ] Can re-import failed rows

---

### 3.4 WhatsApp Business Integration
**File:** `src/pages/admin/Integrations.tsx`
**Status:** Shows toast message
**Complexity:** High
**Estimated Time:** 12-16 hours

**Current State:**
- Integration card exists
- "Set Up" button shows toast

**Implementation Steps:**
1. Research WhatsApp Business API
2. Create configuration UI
3. Implement OAuth flow
4. Test message sending
5. Integrate with communication system
6. Add webhook handling

**Dependencies:**
- WhatsApp Business API account
- OAuth implementation
- Webhook infrastructure

---

### 3.5 SMS Gateway Integration
**File:** `src/pages/admin/Integrations.tsx`
**Status:** Shows toast message
**Complexity:** Medium
**Estimated Time:** 8-10 hours

**Current State:**
- Integration card exists
- "Set Up" button shows toast

**Implementation Steps:**
1. Research SMS provider (Twilio, Africa's Talking, etc.)
2. Create configuration UI
3. Implement API integration
4. Test SMS sending
5. Integrate with communication system
6. Add quota management

**Dependencies:**
- SMS provider account
- SMS API integration
- Quota tracking

---

### 3.6 Single Sign-On (SSO)
**File:** `src/pages/admin/Integrations.tsx`
**Status:** Shows toast message
**Complexity:** Very High
**Estimated Time:** 20-30 hours

**Current State:**
- Integration card exists
- "Set Up" button shows toast

**Implementation Steps:**
1. Research SSO providers (SAML, OAuth, etc.)
2. Design SSO flow
3. Implement provider configuration
4. Create SSO login flow
5. Handle user mapping
6. Test with multiple providers

**Dependencies:**
- SSO provider accounts
- SAML/OAuth libraries
- User mapping logic

---

### 3.7 Platform Subscriptions - Manage Features
**File:** `src/pages/platform/PlatformSubscriptions.tsx`
**Status:** Navigates to `/platform/plans`
**Complexity:** Low
**Estimated Time:** 2-3 hours

**Current State:**
- Button navigates to plans page
- Verify plans page exists and works

**Implementation Steps:**
1. Verify `/platform/plans` route exists
2. Verify page functionality
3. If missing, create feature management UI
4. Connect to plan entitlements

**Dependencies:**
- Plans page
- Plan entitlements system

---

### 3.8 Data Export (Various Pages)
**Files:** Multiple
**Status:** Various
**Complexity:** Low-Medium
**Estimated Time:** 2-4 hours each

**Locations:**
- Bank accounts export
- Student data export
- Staff data export
- Financial data export

**Implementation Steps:**
1. Create reusable export utility
2. Implement CSV export
3. Implement PDF export (where needed)
4. Add to each page

**Dependencies:**
- Export utilities
- Data formatting logic

---

### 3.9 View Account Details (Bank Accounts)
**File:** `src/pages/finance/BankAccounts.tsx`
**Status:** Shows toast message
**Complexity:** Low
**Estimated Time:** 3-4 hours

**Current State:**
- "View" button shows toast

**Implementation Steps:**
1. Create account details dialog
2. Show account information
3. Show recent transactions
4. Show balance history
5. Add edit/delete options (if applicable)

**Dependencies:**
- Account data
- Transaction data

---

### 3.10 Localization Settings Implementation
**File:** `src/pages/admin/SchoolSettings.tsx`
**Status:** Fields disabled
**Complexity:** Low
**Estimated Time:** 2-3 hours

**Current State:**
- Fields exist but are disabled
- Values are hardcoded

**Implementation Steps:**
1. Enable form fields
2. Add form state
3. Implement save logic
4. Apply settings globally
5. Add validation

**Dependencies:**
- Settings storage
- Global state management

---

## 4. LOW PRIORITY FEATURES (Priority: P3)

### 4.1 Payment Method Selector - Additional Methods
**File:** `src/components/fees/PaymentMethodSelector.tsx`
**Status:** Shows "Coming Soon"
**Complexity:** Medium
**Estimated Time:** 6-8 hours each

**Methods:**
- Bank cards (Visa/Mastercard)
- Mobile wallets (other providers)
- Cryptocurrency (if applicable)

---

### 4.2 Advanced Analytics Features
**Files:** Various analytics pages
**Status:** Some features may be incomplete
**Complexity:** Medium-High
**Estimated Time:** 8-12 hours

**Features:**
- Custom report builder
- Scheduled reports
- Report sharing
- Advanced filtering

---

### 4.3 Offline Pack Management Enhancements
**File:** `src/pages/OfflinePacksManagement.tsx`
**Status:** May have incomplete features
**Complexity:** Medium
**Estimated Time:** 6-8 hours

**Features:**
- Pack versioning
- Automatic updates
- Pack analytics
- Custom pack creation

---

### 4.4 Communication Features Enhancements
**Files:** Communication components
**Status:** Core features work, enhancements needed
**Complexity:** Medium
**Estimated Time:** 4-6 hours each

**Features:**
- Message templates
- Scheduled messages
- Bulk messaging
- Message analytics

---

### 4.5 Reporting Enhancements
**Files:** Report generation pages
**Status:** Basic reports work
**Complexity:** Medium
**Estimated Time:** 6-8 hours each

**Features:**
- Custom report templates
- Report scheduling
- Report sharing
- Export formats

---

## Implementation Priority Matrix

### Phase 1: Critical Core (Week 1-2)
1. School Settings - All 5 sections
2. M-Pesa Integration - Connection Test & Save
3. API Key Regeneration

**Total Estimated Time:** 30-40 hours

### Phase 2: High Priority (Week 3-4)
4. Department Management
5. Finance Reports - Export & Statements
6. M-Pesa Reconciliation
7. Bank Account Integration (start)

**Total Estimated Time:** 50-70 hours

### Phase 3: Medium Priority (Week 5-6)
8. Stripe Integration
9. Additional Payment Methods
10. Import Details View
11. WhatsApp/SMS Integration
12. SSO (if needed)

**Total Estimated Time:** 40-60 hours

### Phase 4: Low Priority (Week 7+)
13. All remaining enhancements
14. Polish and optimization

**Total Estimated Time:** 30-50 hours

---

## Risk Assessment

### High Risk Items
- **Bank Account Integration:** Complex, requires third-party services
- **SSO Integration:** Security-sensitive, complex
- **M-Pesa Reconciliation:** Complex matching logic

### Medium Risk Items
- **Department Management:** Requires careful data modeling
- **Finance Reports:** Data accuracy critical

### Low Risk Items
- **School Settings:** Straightforward CRUD
- **API Key Regeneration:** Well-defined pattern
- **Export Functions:** Reusable utilities

---

## Dependencies & Prerequisites

### External Services Needed
1. M-Pesa API credentials
2. Stripe account
3. SMS provider account
4. WhatsApp Business API account
5. Bank API provider (for bank integration)
6. SSO provider (if implementing SSO)

### Internal Infrastructure
1. All database tables exist
2. RLS policies configured
3. Edge functions created (where needed)
4. Webhook endpoints configured

---

## Testing Strategy

### Unit Tests
- All hooks and utilities
- Form validation
- Data transformation

### Integration Tests
- API integrations
- Database operations
- Payment flows

### E2E Tests
- Complete user workflows
- Multi-step processes
- Error scenarios

---

## Success Metrics

### Phase 1 Success
- [ ] All school settings save correctly
- [ ] M-Pesa integration works end-to-end
- [ ] API keys can be regenerated

### Phase 2 Success
- [ ] Department management fully functional
- [ ] Financial reports generate correctly
- [ ] M-Pesa reconciliation works

### Overall Success
- [ ] 0 unimplemented critical features
- [ ] All high-priority features working
- [ ] User acceptance testing passed
- [ ] Production deployment successful

---

## Notes

- All placeholder implementations have proper error handling and loading states
- Most hooks and utilities already exist - need to connect them
- Database schema appears complete
- Focus on connecting existing pieces rather than building from scratch

---

## Next Steps

1. **Review this plan** with stakeholders
2. **Prioritize** based on business needs
3. **Assign** developers to phases
4. **Set up** development environment
5. **Begin Phase 1** implementation
6. **Track progress** using this document

---

**Document Version:** 1.0
**Last Updated:** 2025-01-17
**Maintained By:** Development Team

