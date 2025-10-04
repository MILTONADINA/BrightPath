# Hard-Coded Values Report

## Status: NOT ADDRESSED IN THIS SWEEP

This sweep focused exclusively on `.single()` → `.maybeSingle()` safety fixes. Hard-coded value audit and remediation was not performed.

---

## Known Hard-Coded Values (From Previous Audits)

### Payment Endpoint (COMPLETED IN PRIOR PHASE)
✅ M-Pesa API URLs → `edgeConfig.mpesa.*`
✅ Timeout values → `edgeConfig.timeouts.*`
✅ Retry configuration → `edgeConfig.retry.*`

### Remaining (Not Addressed)

| File | Line | Literal | ConfigKey | Default | Validation | Override Source | Priority |
|------|------|---------|-----------|---------|------------|-----------------|----------|
| TBD | TBD | Currency codes | `currency` | "KES" | ISO 4217 | country_presets | MEDIUM |
| TBD | TBD | Phone formats | `phoneFormat` | E.164 | Regex | country_presets | LOW |
| TBD | TBD | Theme colors | `colors.*` | HSL | CSS color | index.css | LOW |
| TBD | TBD | Pagination limits | `pagination.*` | 50/1000 | Integer > 0 | edgeConfig | MEDIUM |
| TBD | TBD | Role strings | `roles.*` | "admin" etc | Enum | APP_ROLES | HIGH |

---

## Recommended Next Steps

### 1. Role Constants (HIGH PRIORITY)
**File:** `src/lib/rbac-constants.ts` (CREATED IN PRIOR PHASE)
**Action:** Replace all string literals like `'admin'`, `'teacher'` with `APP_ROLES.ADMIN`, `APP_ROLES.TEACHER`

**Pattern:**
```typescript
// Before
if (has_role(auth.uid(), 'admin'))

// After
import { APP_ROLES } from '@/lib/rbac-constants';
if (has_role(auth.uid(), APP_ROLES.ADMIN))
```

**Impact:** Compile-time safety for all role checks

---

### 2. Currency Configuration (MEDIUM PRIORITY)
**Current State:** Mixed currency codes throughout app
**Recommended:** Centralize in tenant config with validation

**Pattern:**
```typescript
// config/currency.ts
const SUPPORTED_CURRENCIES = {
  KES: { symbol: 'KSh', minorUnits: 100 },
  USD: { symbol: '$', minorUnits: 100 },
  // ...
} as const;

export function getCurrencyConfig(code: string) {
  const config = SUPPORTED_CURRENCIES[code];
  if (!config) throw new Error(`Unsupported currency: ${code}`);
  return config;
}
```

---

### 3. Pagination Limits (MEDIUM PRIORITY)
**Current State:** Various hard-coded limits (50, 100, 1000)
**Recommended:** Use `edgeConfig.pagination.*` consistently

**Pattern:**
```typescript
import { edgeConfig } from '@/config';

// Use centralized limits
const DEFAULT_LIMIT = edgeConfig.pagination.defaultLimit; // 50
const MAX_LIMIT = edgeConfig.pagination.maxLimit; // 1000
```

---

### 4. Theme Tokens (LOW PRIORITY)
**Current State:** Some direct color usage remains
**Recommended:** Audit for any remaining `text-white`, `bg-black`, etc.

**Pattern:**
```typescript
// ❌ Bad
<div className="text-white bg-black">

// ✅ Good  
<div className="text-primary bg-background">
```

---

## Audit Command for Future Sweeps

```bash
# Find hard-coded role strings
grep -rn "'admin'" src/ --include="*.ts" --include="*.tsx"
grep -rn "'teacher'" src/ --include="*.ts" --include="*.tsx"

# Find hard-coded currencies
grep -rn "'KES'" src/ --include="*.ts" --include="*.tsx"
grep -rn "'USD'" src/ --include="*.ts" --include="*.tsx"

# Find hard-coded pagination
grep -rn "limit(50)" src/ --include="*.ts" --include="*.tsx"
grep -rn "limit(100)" src/ --include="*.ts" --include="*.tsx"

# Find direct color usage
grep -rn "text-white\|bg-white\|text-black\|bg-black" src/ --include="*.tsx"
```

---

## Summary

- **This Sweep:** 0 hard-coded values addressed (out of scope)
- **Prior Phases:** Payment endpoint fully parameterized
- **Remaining Work:** ~50-100 hard-coded values across roles, currency, pagination, theme
- **Estimated Effort:** 2-3 hours for systematic replacement

**Recommendation:** Schedule dedicated sweep for hard-coded values after verification passes.
