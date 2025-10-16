# Console Log Cleanup Guide

## Security Issue
Found 162 instances of `console.log/error/warn/debug` across 89 files. These should use `prodConsole` from `src/lib/production-logger.ts` to prevent sensitive data leakage in production.

## Already Fixed (Critical Files)
✅ src/components/ProtectedRoute.tsx
✅ src/components/auth/PhoneOTPSignup.tsx
✅ src/components/auth/SetupWizard.tsx
✅ src/components/guards/StepUpVerification.tsx
✅ src/components/fees/ManualPaymentDialog.tsx

## Remaining Files Needing Updates

### High Priority (Auth & Payments)
- src/components/admin/CleanupTestUsers.tsx
- src/components/messaging/MessageComposer.tsx
- src/components/fees/MpesaPaymentDialog.tsx (already uses prodConsole.error)
- src/components/settings/SecuritySettings.tsx (already uses prodConsole.error)

### Medium Priority (Data Processing)
- src/components/grades/GradeImportDialog.tsx
- src/components/analytics/AnalyticsExportDialog.tsx
- src/components/onboarding/steps/GroupConfigurationStep.tsx
- src/components/onboarding/steps/OrgBasicsStep.tsx
- src/components/onboarding/steps/integrations/MPesaIntegration.tsx

### Low Priority (UI/UX)
- src/components/common/HelpReportFAB.tsx (logs support tickets)
- src/components/settings/UserGuideSection.tsx
- src/components/pwa/InstallPrompt.tsx
- src/components/onboarding/ContinueSetupBanner.tsx

### Service Worker (Acceptable)
- public/sw.js - Lines 16, 93, 118 (Service worker console logs are acceptable for debugging)
- public/service-worker.js - Line 100

## Pattern to Replace

```typescript
// ❌ BAD - Exposes data in production
console.log("User data:", userData);
console.error("API error:", error);

// ✅ GOOD - Redacts sensitive fields
import { prodConsole } from '@/lib/production-logger';
prodConsole.log("User data:", userData);  // Auto-redacts password, token, etc.
prodConsole.error("API error:", error);    // Safe error logging
```

## Auto-Redacted Fields
The `prodConsole` utility automatically redacts:
- password
- token
- secret
- apiKey / api_key
- consumerKey / consumer_key
- consumerSecret / consumer_secret
- passkey
- pin
- otp
- authorization

## Production Behavior
- `prodConsole.log()` - Only logs in development
- `prodConsole.debug()` - Only logs in development
- `prodConsole.info()` - Only logs in development
- `prodConsole.warn()` - Always logs (redacted in production)
- `prodConsole.error()` - Always logs (redacted in production)
