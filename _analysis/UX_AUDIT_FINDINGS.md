# UX Audit Findings Register

## Findings Format
Title · Type · Severity · Location · Proposed Fix · Acceptance Criteria · Status

---

## 2.1 Navigation & Information Architecture

### F001: BottomNav not role-aware
**Type**: Navigation
**Severity**: High
**Location**: `src/components/mobile/BottomNav.tsx`
**Issue**: Hardcoded nav items, not filtered by user role/capabilities
**Proposed Fix**: Use `useRoleNavigation` hook to filter items by role, similar to AppSidebar
**Acceptance Criteria**:
- Bottom nav shows only items user can access
- Items match desktop sidebar where applicable
- No "no access" states visible

### F002: Navigation labels inconsistency
**Type**: Consistency
**Severity**: Medium
**Location**: Multiple (Index.tsx, AppSidebar, BottomNav)
**Issue**: "Sign in" vs "Login", "Sign up" vs "Create account" inconsistencies
**Proposed Fix**: Standardize to "Sign in" and "Sign up" across all entry points
**Acceptance Criteria**: All auth entry points use consistent terminology

### F003: "No access" visible in AppSidebar
**Type**: Navigation
**Severity**: Medium
**Location**: `src/components/layout/AppSidebar.tsx:104`
**Issue**: Shows "No access" message when user has no navigation items
**Proposed Fix**: Hide sidebar entirely or show helpful message with contact info, not "No access"
**Acceptance Criteria**: No noisy "no access" states visible

### F004: Missing breadcrumbs
**Type**: Navigation
**Severity**: Low
**Location**: Multiple pages (MarkAttendance, PaymentPlans, etc.)
**Issue**: No breadcrumb navigation to help wayfinding
**Proposed Fix**: Add breadcrumb component to FormPage pattern
**Acceptance Criteria**: All multi-level pages show breadcrumbs

---

## 2.2 Auth Flow

### F005: Duplicated "Password" label
**Type**: Copy
**Severity**: Medium
**Location**: `src/pages/Auth.tsx:245`
**Issue**: Label says "Password" but PasswordInput component may also show label
**Proposed Fix**: Check PasswordInput component, ensure no duplicate labels
**Acceptance Criteria**: Single clear "Password" label per field

### F006: Unclear email/username login
**Type**: Flow
**Severity**: Medium
**Location**: `src/pages/Auth.tsx`
**Issue**: No clear indication that users can login with username OR email
**Proposed Fix**: Add helper text: "Enter your email or username"
**Acceptance Criteria**: Users understand they can use either identifier

### F007: Error recovery links missing
**Type**: Error Handling
**Severity**: Medium
**Location**: `src/pages/Auth.tsx`, `src/components/auth/UsernameLoginForm.tsx`
**Issue**: Error messages don't include recovery actions (e.g., "Forgot password?" link near error)
**Proposed Fix**: Add contextual recovery links in error messages
**Acceptance Criteria**: Every error has a clear next action

---

## 2.3 Onboarding Flow

### F008: No undo capability in attendance
**Type**: Flow
**Severity**: Medium
**Location**: `src/pages/MarkAttendance.tsx`
**Issue**: Once saved, attendance cannot be easily undone
**Proposed Fix**: Add "Undo" toast action after save, allow reverting last change
**Acceptance Criteria**: Users can undo last attendance save within 5 seconds

### F009: Wizard navigation unclear
**Type**: Navigation
**Severity**: Low
**Location**: `src/components/onboarding/OnboardingLayout.tsx`
**Issue**: Back button exists but skip behavior unclear
**Proposed Fix**: Add "Skip" button with tooltip explaining consequences
**Acceptance Criteria**: Users understand skip vs back vs next

### F010: Missing progress indicator clarity
**Type**: Feedback
**Severity**: Low
**Location**: `src/components/onboarding/OnboardingLayout.tsx:33`
**Issue**: Progress bar exists but step names not shown
**Proposed Fix**: Show step names in progress indicator or tooltip
**Acceptance Criteria**: Users can see which step they're on by name

---

## 2.4 Attendance & Fees

### F011: No batch confirmation for "Mark All"
**Type**: Flow
**Severity**: Medium
**Severity**: `src/pages/MarkAttendance.tsx:113`
**Issue**: "Mark All Present/Absent" has no confirmation for large classes
**Proposed Fix**: Add confirmation dialog if class > 20 students
**Acceptance Criteria**: Destructive batch actions require confirmation

### F012: Loading state too generic
**Type**: Feedback
**Severity**: Low
**Location**: `src/pages/MarkAttendance.tsx:151`
**Issue**: Just shows "Loading..." text
**Proposed Fix**: Add skeleton loader matching table structure
**Acceptance Criteria**: Loading states show structure of coming content

### F013: Payment flow lacks idempotency feedback
**Type**: Flow
**Severity**: High
**Location**: `src/hooks/useFees.ts`, payment components
**Issue**: No clear indication if payment is processing, retry unclear
**Proposed Fix**: Show loading state, disable button, show retry option if fails
**Acceptance Criteria**: Users know payment status and can safely retry

---

## 2.5 Feedback & Error Handling

### F014: Toast duration inconsistent
**Type**: Consistency
**Severity**: Low
**Location**: Multiple (uses both Sonner and shadcn toast)
**Issue**: No standardized duration (some use default, some custom)
**Proposed Fix**: Use config from `src/lib/config.ts` (toastDuration: 5000ms) consistently
**Acceptance Criteria**: All toasts use same duration unless explicitly overridden

### F015: Missing aria-describedby on form fields
**Type**: A11y
**Severity**: High
**Location**: All form components
**Issue**: Error messages not linked to fields via aria-describedby
**Proposed Fix**: Add aria-describedby to all Input components when errors exist
**Acceptance Criteria**: Screen readers announce errors with field names

### F016: No error summary focus jump
**Type**: A11y
**Severity**: Medium
**Location**: Form components
**Issue**: When form has errors, focus doesn't jump to error summary
**Proposed Fix**: Add error summary at top of form, focus on mount if errors
**Acceptance Criteria**: Keyboard users land on error summary first

---

## 2.6 Microcopy & Content

### F017: Inconsistent verb usage
**Type**: Copy
**Severity**: Medium
**Location**: Multiple
**Issue**: Mix of "Login"/"Sign in", "Register"/"Sign up", "Save"/"Submit"
**Proposed Fix**: Create `src/lib/constants/copy.ts` with standardized verbs
**Acceptance Criteria**: All buttons/links use consistent terminology

### F018: Empty state lacks guidance
**Type**: Copy
**Severity**: Low
**Location**: `src/pages/PaymentPlans.tsx:108`
**Issue**: Empty state shows icon + text but no action button
**Proposed Fix**: Add "Create Payment Plan" button to empty state
**Acceptance Criteria**: Every empty state has a clear next action

---

## 2.7 Mobile & Responsiveness

### F019: Table not responsive on mobile
**Type**: Mobile
**Severity**: High
**Location**: `src/pages/MarkAttendance.tsx:272`
**Issue**: Table causes horizontal scroll on mobile
**Proposed Fix**: Convert to card layout on mobile breakpoint
**Acceptance Criteria**: No horizontal scroll on any mobile screen

### F020: Touch targets may be too small
**Type**: Mobile
**Severity**: Medium
**Location**: Multiple (Select triggers, small buttons)
**Issue**: Some interactive elements < 44×44px
**Proposed Fix**: Audit all touch targets, ensure min-h-[44px] min-w-[44px]
**Acceptance Criteria**: All interactive elements meet 44×44px minimum

### F021: Bottom nav not sticky on scroll
**Type**: Mobile
**Severity**: Low
**Location**: `src/components/mobile/BottomNav.tsx:21`
**Issue**: Already fixed, but verify safe-area-pb works on iOS
**Proposed Fix**: Test on iOS devices, ensure safe area padding correct
**Acceptance Criteria**: Bottom nav respects iOS safe areas

---

## 2.8 Accessibility (WCAG 2.2 A/AA)

### F022: Missing keyboard shortcuts
**Type**: A11y
**Severity**: Medium
**Location**: Modals, dialogs
**Issue**: ESC to close documented but not always working
**Proposed Fix**: Ensure all Sheet/Dialog components handle ESC properly
**Acceptance Criteria**: All modals close with ESC key

### F023: Focus trap not verified
**Type**: A11y
**Severity**: High
**Location**: `src/components/ui/dialog.tsx`, `src/components/ui/sheet.tsx`
**Issue**: Focus trap may not be working correctly
**Proposed Fix**: Test with keyboard navigation, verify focus stays in modal
**Acceptance Criteria**: Tab navigation cycles within modal only

### F024: Language switcher not exposed
**Type**: A11y
**Location**: `src/components/localization/LanguageSelector.tsx`
**Issue**: May not be keyboard accessible or screen reader friendly
**Proposed Fix**: Ensure keyboard navigation and ARIA labels
**Acceptance Criteria**: Language switcher fully keyboard/SR accessible

---

## 2.9 Consistency & Patterns

### F025: Glassmorphism header inconsistent
**Type**: Consistency
**Severity**: Low
**Location**: Index.tsx, DashboardLayout, AppHeader
**Issue**: Slight variations in backdrop-blur classes
**Proposed Fix**: Create NavBar.Glass component for reuse
**Acceptance Criteria**: All headers use same glassmorphism pattern

### F026: Dialog/drawer standardization missing
**Type**: Consistency
**Severity**: Low
**Location**: Multiple dialog implementations
**Issue**: Some dialogs use Dialog, some use Sheet, inconsistent sizing
**Proposed Fix**: Define standard patterns (Dialog for desktop, Sheet for mobile)
**Acceptance Criteria**: Consistent dialog/drawer behavior

---

## Summary

**Total Findings**: 26
**Blockers**: 0
**High**: 6
**Medium**: 12
**Low**: 8

**Next Steps**: Create pattern components, fix role awareness, standardize copy, improve mobile UX, enhance accessibility.

