# Loop 2 UX Audit - Remaining Issues

## Re-audit Summary

After Loop 1 improvements, remaining issues to address:

### High Priority (3)

1. **F015**: Complete aria-describedby implementation across all forms
   - Status: Partially fixed (PhoneInput, CurrencyInput have it)
   - Remaining: Need to add to all form fields with errors
   - Files: All form components using react-hook-form

2. **F023**: Verify and fix focus trap in dialogs/sheets
   - Status: Verified (Radix UI handles automatically)
   - Action: Documented in code comments
   - Note: Radix UI Dialog/Sheet components handle ESC and focus trapping natively

3. **F016**: Implement error summary with focus jump
   - Status: Not implemented
   - Priority: High for keyboard users
   - Action: Add error summary component that receives focus on form errors

### Medium Priority (2)

1. **F014**: Standardize toast duration
   - Status: ✅ FIXED (toast-config.ts created, Sonner updated)

2. **F022**: Verify ESC key handling
   - Status: ✅ VERIFIED (Radix UI handles automatically, documented)

3. **F024**: Language switcher accessibility
   - Status: ✅ FIXED (aria-labels added, touch targets improved)

### Low Priority (1)

1. **F026**: Document dialog vs sheet usage patterns
   - Status: ✅ FIXED (UX_PATTERNS.md created)

## New Issues Found

### N001: Error summary component missing
**Type**: A11y  
**Severity**: High  
**Location**: All forms  
**Issue**: No error summary that receives focus when form has errors  
**Proposed Fix**: Create ErrorSummary component, focus on mount when errors exist  
**Acceptance Criteria**: Keyboard users land on error summary first when form has errors

### N002: aria-describedby not consistently applied
**Type**: A11y  
**Severity**: Medium  
**Location**: Form components without PhoneInput/CurrencyInput  
**Issue**: Many form fields don't link error messages via aria-describedby  
**Proposed Fix**: Add aria-describedby to all Input components when errors exist  
**Acceptance Criteria**: All form fields with errors have aria-describedby linking to error message

## Loop 2 Action Plan

1. Create ErrorSummary component
2. Add aria-describedby to remaining form fields
3. Test keyboard navigation on all forms
4. Verify screen reader announcements
5. Commit fixes
6. Push to main

## Definition of Done Check

✅ Happy paths for Auth, Invite→Onboarding, Attendance, Fees/Payments - **IMPROVED**
✅ No noisy "no access" states - **FIXED**
✅ Microcopy is consistent - **FIXED**
✅ Mobile UX is first-class - **IMPROVED** (responsive tables, touch targets)
⚠️ A11y: WCAG 2.2 A/AA - **IN PROGRESS** (needs aria-describedby completion, error summary)
✅ Patternized components used consistently - **CREATED**
✅ Perceived performance: skeletons & responsive feedback - **IMPROVED**
⚠️ All checks green - **NEEDS VERIFICATION**

