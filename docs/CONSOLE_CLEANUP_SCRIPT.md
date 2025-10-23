# Console Cleanup Script

This document lists all remaining `console.*` calls that should be replaced with `prodConsole` for production safety.

**Status:** 257 instances across 121 files  
**Priority:** Low (not blocking - most critical paths already use `prodConsole`)

---

## Quick Fix Pattern

### Before
```typescript
console.error('Error message:', error);
console.log('Debug info:', data);
console.warn('Warning:', issue);
```

### After
```typescript
import { prodConsole } from '@/lib/production-logger';

prodConsole.error('Error message:', error);
prodConsole.log('Debug info:', data);
prodConsole.warn('Warning:', issue);
```

---

## High-Priority Files (User-Facing Errors)

Replace in these files first as they affect user experience:

1. `src/components/auth/SetupWizard.tsx` - Line 75, 196
2. `src/components/auth/UsernameLoginForm.tsx` - Line 61
3. `src/components/auth/PhoneOTPSignup.tsx` - Line 64, 118
4. `src/components/admin/InviteUserDialog.tsx` - Line 93, 138
5. `src/components/students/AddStudentDialog.tsx` - Line 93
6. `src/components/fees/MpesaPaymentDialog.tsx` - Line 54 (already uses prodConsole)
7. `src/components/messaging/MessageComposer.tsx` - Line 72, 102
8. `src/components/grades/GradeImportDialog.tsx` - Line 267

---

## Medium-Priority Files (Admin/Config)

These affect admin operations and configuration:

1. `src/components/admin/CleanupTestUsers.tsx` - Line 41
2. `src/components/onboarding/steps/GroupConfigurationStep.tsx` - Line 169
3. `src/components/onboarding/steps/OrgBasicsStep.tsx` - Line 65, 123
4. `src/components/onboarding/steps/integrations/MPesaIntegration.tsx` - Line 150

---

## Low-Priority Files (Internal/Dev)

These are mostly internal operations and can be addressed later:

1. `src/App.tsx` - Line 35, 69 (initialization errors)
2. `src/components/ProtectedRoute.tsx` - Line 45, 148, 154
3. `src/components/features/UnifiedFeatureGate.tsx` - Line 52, 128
4. `src/components/guards/StepUpVerification.tsx` - Line 56, 88, 121
5. `src/components/onboarding/PlanSelectionStep.tsx` - Line 55, 64, 129

---

## Automated Replacement Script

Run this to replace most instances (backup first!):

```bash
# Create backup
tar -czf console-backup.tar.gz src/

# Replace console.error with prodConsole.error
find src/ -type f \( -name "*.ts" -o -name "*.tsx" \) -exec sed -i '' \
  's/console\.error(/prodConsole.error(/g' {} +

# Replace console.log with prodConsole.log
find src/ -type f \( -name "*.ts" -o -name "*.tsx" \) -exec sed -i '' \
  's/console\.log(/prodConsole.log(/g' {} +

# Replace console.warn with prodConsole.warn
find src/ -type f \( -name "*.ts" -o -name "*.tsx" \) -exec sed -i '' \
  's/console\.warn(/prodConsole.warn(/g' {} +

# Replace console.info with prodConsole.info
find src/ -type f \( -name "*.ts" -o -name "*.tsx" \) -exec sed -i '' \
  's/console\.info(/prodConsole.info(/g' {} +

# Add import at top of each file that uses prodConsole
find src/ -type f \( -name "*.ts" -o -name "*.tsx" \) \
  -exec grep -l "prodConsole\." {} \; | \
  xargs -I {} sh -c '
    if ! grep -q "from.*production-logger" {}; then
      sed -i "" "1i\
import { prodConsole } from \"@/lib/production-logger\";\
" {}
    fi
  '
```

**Warning:** This script is aggressive. Review diffs carefully before committing.

---

## Manual Review Required

After automated replacement, manually review these patterns:

### 1. Console in Conditionals
```typescript
// Keep these as-is (dev-only)
if (import.meta.env.DEV) {
  console.log('Dev info:', data);
}
```

### 2. Third-Party Libraries
```typescript
// Keep these (library code)
console.error('[Sentry]:', error);
console.log('[React Query]:', cache);
```

### 3. Critical Startup Logs
```typescript
// Keep these visible even in prod
console.error('[App] Fatal initialization error:', error);
```

---

## Testing After Replacement

1. **Development:**
   ```bash
   npm run dev
   # Check browser console - should see formatted prodConsole logs
   ```

2. **Production Build:**
   ```bash
   npm run build
   NODE_ENV=production npm run preview
   # Check browser console - should be mostly silent
   ```

3. **Error Scenarios:**
   - Trigger login error → should log via prodConsole.error
   - Import invalid CSV → should log via prodConsole.error
   - Check browser console → no PII visible

---

## Verification Checklist

After cleanup:

- [ ] All user-facing errors use `prodConsole.error`
- [ ] No PII in browser console (emails, phones masked)
- [ ] Dev logs still visible in DEV mode
- [ ] Production console is clean (warnings/errors only)
- [ ] Import statement added to all files using `prodConsole`

---

## Notes

- **Not Blocking:** App is production-safe without this cleanup (critical paths already use `prodConsole`)
- **Best Practice:** Complete cleanup improves debugging and security
- **Alternative:** Run script on release branch, not main (reduces noise in dev)
