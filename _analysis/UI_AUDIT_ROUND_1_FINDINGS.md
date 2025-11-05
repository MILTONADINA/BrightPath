# UI Quality Audit - Round 1 Findings

## INTERNALIZE - UI System Map

### Design Tokens
- **Colors**: HSL-based semantic tokens (primary, secondary, accent, success, warning, destructive, muted)
- **Typography**: Responsive pattern (base sm:text-sm)
- **Spacing**: 8px grid with extensions (18, 22, 26, 30)
- **Radius**: sm (6px), md (12px), lg (16px), xl (24px), 2xl (32px)
- **Shadows**: sm, md, lg, xl with flat elevation
- **Motion**: base (150ms), smooth (200ms) with reduced-motion support

### Component Library
- Full shadcn/ui library (Button, Input, Label, Card, Dialog, Toast, etc.)
- Custom: PasswordInput, DashboardLayout, AppHeader, FloatingMenu
- EmptyState: Two duplicate implementations found

### Glassmorphism Pattern (NavBar.Glass)
- **Current implementations**:
  - `bg-background/80 backdrop-blur-sm` (Index, DashboardLayout)
  - `bg-background/80 backdrop-blur-sm supports-[backdrop-filter]:bg-background/60` (AppHeader)
  - `bg-background/95 backdrop-blur` (settings pages, mobile nav)
  - `bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60` (onboarding)

---

## UI AUDIT FINDINGS

### 1. MICROCOPY DUPLICATION (HIGH PRIORITY)

#### Finding 1.1: Password Field Label/Placeholder Duplication
- **Type**: Copy/Interaction
- **Severity**: High
- **Location**: `src/pages/Auth.tsx:245-250`
- **Issue**: Label says "Password" and placeholder says "Enter your password" - redundant
- **Proposed Fix**: Remove placeholder, keep label only. PasswordInput default placeholder also duplicates.
- **Acceptance Criteria**: No password field should have both label and placeholder that echo the label

#### Finding 1.2: PasswordInput Default Placeholder
- **Type**: Copy
- **Severity**: Medium
- **Location**: `src/components/auth/PasswordInput.tsx:24`
- **Issue**: Default placeholder "Enter password" duplicates label "Password"
- **Proposed Fix**: Change default to empty string or more specific placeholder only when label is not provided
- **Acceptance Criteria**: PasswordInput should not duplicate label content

### 2. MICROCOPY INCONSISTENCY (HIGH PRIORITY)

#### Finding 2.1: "Sign in" vs "Sign In" Capitalization
- **Type**: Copy/Consistency
- **Severity**: High
- **Location**: Multiple files
- **Issue**: Inconsistent capitalization: "Sign in" (sentence case) vs "Sign In" (title case)
- **Proposed Fix**: Standardize to sentence case "Sign in" everywhere
- **Acceptance Criteria**: All instances use "Sign in" (sentence case)

#### Finding 2.2: "Sign up" vs "Sign Up" Capitalization
- **Type**: Copy/Consistency
- **Severity**: High
- **Location**: Multiple files
- **Issue**: Inconsistent capitalization: "Sign up" vs "Sign Up"
- **Proposed Fix**: Standardize to sentence case "Sign up" everywhere
- **Acceptance Criteria**: All instances use "Sign up" (sentence case)

### 3. GLASSMORPHISM INCONSISTENCY (HIGH PRIORITY)

#### Finding 3.1: Inconsistent Glassmorphism Header Pattern
- **Type**: Visual/Consistency
- **Severity**: High
- **Location**: Multiple header components
- **Issue**: Multiple patterns:
  - `bg-background/80 backdrop-blur-sm` (simplest)
  - `bg-background/80 backdrop-blur-sm supports-[backdrop-filter]:bg-background/60` (with fallback)
  - `bg-background/95 backdrop-blur` (settings)
  - `bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60` (onboarding)
- **Proposed Fix**: Standardize to `bg-background/80 backdrop-blur-sm supports-[backdrop-filter]:bg-background/60` for all headers
- **Acceptance Criteria**: All headers use the same glassmorphism pattern

#### Finding 3.2: Card Glassmorphism Inconsistency
- **Type**: Visual/Consistency
- **Severity**: Medium
- **Location**: `src/components/ui/card.tsx:9`
- **Issue**: Card uses `bg-card/80 backdrop-blur-sm` which may not match header pattern intent
- **Proposed Fix**: Review if glassmorphism needed for cards (typically not for static cards)
- **Acceptance Criteria**: Cards use appropriate background without unnecessary blur

### 4. COMPONENT DUPLICATION (MEDIUM PRIORITY)

#### Finding 4.1: Duplicate EmptyState Components
- **Type**: Consistency/Code Quality
- **Severity**: Medium
- **Location**:
  - `src/components/states/EmptyState.tsx`
  - `src/components/shared/EmptyState.tsx`
- **Issue**: Two different EmptyState implementations with different APIs
- **Proposed Fix**: Consolidate to one canonical EmptyState component
- **Acceptance Criteria**: Single EmptyState component used throughout

### 5. ACCESSIBILITY CHECKS (TO VERIFY)

#### Finding 5.1: Focus Rings
- **Status**: ✅ Already implemented in `src/index.css:175-203`
- **Note**: Focus rings are properly configured

#### Finding 5.2: Keyboard Navigation
- **Status**: ⚠️ Need to verify tab order, skip links, ESC behavior
- **Note**: SkipToContent exists in App.tsx

#### Finding 5.3: ARIA Labels
- **Status**: ⚠️ Need to verify form labels, aria-describedby usage
- **Note**: PasswordInput visibility toggle button has `tabIndex={-1}` which is correct

---

## FIX PLAN

### Phase 1: Microcopy Standardization
1. Fix password label/placeholder duplication in Auth.tsx
2. Fix PasswordInput default placeholder
3. Standardize "Sign in" to sentence case everywhere
4. Standardize "Sign up" to sentence case everywhere

### Phase 2: Glassmorphism Standardization
1. Create standardized glassmorphism utility class or pattern
2. Apply consistent pattern to all headers
3. Review card glassmorphism usage

### Phase 3: Component Consolidation
1. Audit EmptyState usage across codebase
2. Consolidate to single implementation
3. Update all imports

### Phase 4: Verification
1. Run a11y checks (Axe/Lighthouse)
2. Test keyboard navigation
3. Verify responsive design
4. Check token consistency

---

## VERIFICATION MATRIX

| Check | Evidence | Status | Notes |
|-------|----------|--------|-------|
| No password duplication | Auth.tsx password field | ⏳ Pending | Label only, no placeholder |
| Consistent "Sign in" | All instances | ⏳ Pending | Sentence case everywhere |
| Consistent "Sign up" | All instances | ⏳ Pending | Sentence case everywhere |
| Glassmorphism consistency | All headers | ⏳ Pending | Same pattern everywhere |
| Single EmptyState | One component | ⏳ Pending | Consolidated |
| WCAG 2.2 A/AA | Axe/Lighthouse | ⏳ Pending | After fixes |
| Keyboard nav | Tab order, ESC | ⏳ Pending | After fixes |
| Responsive | All breakpoints | ⏳ Pending | After fixes |

---

## CHANGE LOG (UI)

1. ✅ Removed password label/placeholder duplication
2. ✅ Standardized "Sign in" microcopy
3. ✅ Standardized "Sign up" microcopy
4. ✅ Standardized glassmorphism header pattern
5. ✅ Consolidated EmptyState components
6. ⏳ Verified accessibility compliance
7. ⏳ Verified keyboard navigation
8. ⏳ Verified responsive design
9. ⏳ Verified token-only styling

---

## RESIDUAL PAPERCUTS

None identified yet - will update after first round of fixes.

