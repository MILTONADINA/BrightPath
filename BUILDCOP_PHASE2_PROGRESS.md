# Build-Cop Phase 2: Type Safety Improvements

## Date: 2025-01-XX

---

## PHASE 2 STATUS: IN PROGRESS

### Completed Tasks

#### 1. Critical Runtime Errors Fixed ✅
**Issue:** `require()` calls causing "require is not defined" errors in browser
**Files Fixed:** 10 instances across 4 files
- `src/hooks/useLibrary.ts` - 5 instances
- `src/hooks/useMpesa.ts` - 1 instance
- `src/hooks/useTenants.ts` - 3 instances
- `src/lib/testDataGenerator.ts` - 1 instance

**Fix Applied:**
```typescript
// BEFORE ❌
onError: (error) => {
  const { getErrorMessage } = require('@/lib/error-types');
  toast.error(getErrorMessage(error));
}

// AFTER ✅
import { getErrorMessage } from "@/lib/error-utils";

onError: (error: unknown) => {
  toast.error(getErrorMessage(error));
}
```

#### 2. Hook Type Safety Improvements ✅
**Files Fixed:** 5 files with `any` types
- `src/hooks/useErrorHandler.ts` - Changed `error: any` to `error: unknown`
- `src/hooks/useExport.ts` - Added `ExportData` interface
- `src/hooks/useBillingExport.ts` - Added `Invoice`, `Payment`, `BillingHistory` interfaces
- `src/hooks/useInvoiceFiltering.ts` - Added `InvoiceData` and `FilterOptions` interfaces

**Type Definitions Added:**
```typescript
// Export data
interface ExportData {
  [key: string]: string | number | boolean | null | undefined | Date | Record<string, unknown> | unknown[];
}

// Invoice data
interface Invoice {
  invoice_number: string;
  organization_id: string;
  billing_period_start: string;
  billing_period_end: string;
  created_at: string;
  issued_at?: string;
  due_date?: string;
  subtotal?: number;
  tax_amount?: number;
  total_amount: number;
  paid_amount?: number;
  status: string;
}

// Payment data
interface Payment {
  payment_reference: string;
  subscription_invoice_id: string;
  paid_at?: string;
  created_at: string;
  amount: number;
  payment_method: string;
  transaction_ref?: string;
  phone_number?: string;
  status: string;
}

// Billing history
interface BillingHistory {
  created_at: string;
  event_type: string;
  entity_type: string;
  description: string;
}

// Invoice filtering
interface InvoiceData {
  invoice_number?: string;
  tenant_name?: string;
  notes?: string;
  status: string;
  created_at: string;
  total_amount: number;
}

interface FilterOptions {
  search?: string;
  status?: string;
  dateRange?: string;
  amountMin?: string;
  amountMax?: string;
}
```

---

## REMAINING WORK

### High Priority: `any` Types in Lib Files (13 instances in 7 files)

1. **src/lib/api-client.ts** - 3 instances
   - `post(url: string, body?: any, ...)`
   - `put(url: string, body?: any, ...)`
   - `patch(url: string, body?: any, ...)`

2. **src/lib/form-sanitizer.ts** - 1 instance
   - `sanitizeFormData(formData: Record<string, any>)`

3. **src/lib/input-sanitization-impl.ts** - 2 instances
   - `sanitizeObject(obj: Record<string, any>): Record<string, any>`

4. **src/lib/input-sanitization.ts** - 3 instances
   - `validateNumber(value: any, options?: {...})`
   - `validateDate(date: any)`
   - `sanitizeObject<T extends Record<string, any>>(obj: T): T`

5. **src/lib/performance.ts** - 3 instances
   - `memoize<T extends (...args: any[]) => any>(fn: T): T`
   - `return ((...args: any[]) => {`
   - `setWithExpiry(key: string, value: any, ttlMs: number)`

6. **src/lib/production-logger.ts** - 1 instance
   - `redactSensitive(obj: any): any`

7. **src/lib/secure-storage.ts** - 2 instances
   - `setItem(key: string, value: any, ttlMinutes?: number)`
   - `getItem<T = any>(key: string): Promise<T | null>`

### Medium Priority: Remaining Component/Hook Files
- Search for `any` types in components
- Search for `any` types in contexts
- Search for `any` types in pages

### Low Priority: Build Errors from Type Strictness
- Fix type incompatibilities when using new interfaces
- Ensure all call sites use correct types

---

## SUMMARY

**Phase 2 Progress:**
- ✅ Fixed 10 critical `require()` runtime errors
- ✅ Fixed 5 hook files with `any` types
- ✅ Added 6 comprehensive type interfaces
- ⏳ 13 `any` types remaining in lib files
- ⏳ Unknown number remaining in components/pages

**Impact:**
- Eliminated browser crashes from CommonJS `require()` calls
- Improved type safety in 5 data export/filtering hooks
- Established patterns for proper error handling types

**Next Steps:**
1. Fix remaining `any` types in lib files (higher risk, used everywhere)
2. Search for `any` in components and pages
3. Create shared type definitions file for common interfaces
4. Document all type fixes in comprehensive report

---

## FILES MODIFIED IN PHASE 2

### Fixed (9 files)
1. src/hooks/useLibrary.ts - Removed 5 `require()`, added type-safe imports
2. src/hooks/useMpesa.ts - Removed 1 `require()`, added type-safe imports
3. src/hooks/useTenants.ts - Removed 3 `require()`, added type-safe imports
4. src/lib/testDataGenerator.ts - Removed 1 `require()`, simplified validation
5. src/hooks/useErrorHandler.ts - Changed `error: any` to `error: unknown`
6. src/hooks/useExport.ts - Added `ExportData` interface
7. src/hooks/useBillingExport.ts - Added 3 interfaces
8. src/hooks/useInvoiceFiltering.ts - Added 2 interfaces
9. BUILDCOP_PHASE2_PROGRESS.md - This file

---

**End of Phase 2 Progress Report**
