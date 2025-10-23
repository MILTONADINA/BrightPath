# Plan-Based Feature Gating System

Complete documentation for the unified plan-based feature gating and AI features system.

## Overview

This system enforces feature access based on:
1. **Plan tier** (Standalone: Free, Basic, Pro, Enterprise; Group: Core, Standard, Enterprise)
2. **User role** (Owner, Admin, Principal, Teacher, etc.)
3. **Usage quotas** (messages/month, OCR pages/month, etc.)

All enforcement happens at both **API/Edge** and **UI** levels to prevent bypass.

---

## 1. Feature Registry

**File**: `src/lib/features/featureRegistry.ts`

Single source of truth for all features (regular + AI).

### Feature Structure

```typescript
{
  feature_id: string;           // Stable key (e.g., \"ai.ocr.marks\")
  label: string;                // Display name
  description: string;          // User-facing description
  category: FeatureCategory;    // \"core\", \"ai_summaries\", \"finance\", etc.
  visibility: \"menu\"|\"page\"|\"action\";
  group_only?: boolean;         // Only available in Group plans
  standalone_only?: boolean;    // Only available in Standalone plans
  roles_allowed: AppRole[];     // [\"principal\", \"teacher\", ...]
  processing?: \"local\"|\"edge-local\"; // For AI features
  telemetry_keys?: string[];    // Usage tracking keys
  a11y_notes?: string;         // Accessibility guidelines
}
```

### Feature Categories

- **core**: Dashboard, profiles, basic navigation
- **attendance**: Attendance marking, reports, parent views
- **finance**: Invoices, payments, reports
- **communication**: SMS, email, WhatsApp, bulk messaging
- **analytics**: Dashboards, custom reports, exports
- **integrations**: API access, webhooks
- **ai_summaries**: Weekly digests, micro insights
- **ai_templates**: Announcement templates, comment banks, lesson rewrites
- **ai_heuristics**: Anomaly detection, risk radar, timetable checks
- **ai_ocr**: Mark sheet OCR
- **ai_speech**: STT (speech-to-text), TTS (text-to-speech)
- **ai_study**: Flashcards, cloze practice, study planner
- **ai_analytics**: Finance reminders, receipt anomaly detection
- **group_only**: Cross-school features

### Example Features

```typescript
\"ai.ocr.marks\": {
  feature_id: \"ai.ocr.marks\",
  label: \"OCR Mark Sheets\",
  description: \"Tesseract.js OCR of mark sheets to grid (human review required)\",
  category: \"ai_ocr\",
  visibility: \"action\",
  processing: \"local\",
  roles_allowed: [\"exam\", \"teacher\"],
  telemetry_keys: [\"ai.ocr.pages\"],
}

\"communication.sms\": {
  feature_id: \"communication.sms\",
  label: \"SMS Messaging\",
  description: \"Send SMS to parents and staff\",
  category: \"communication\",
  visibility: \"action\",
  roles_allowed: [\"principal\", \"admin\", \"teacher\"],
}
```

---

## 2. Plan Matrix

**File**: `src/lib/features/planMatrix.ts`

Maps plans to features and usage limits.

### Plan Structure

```typescript
{
  code: PlanCode;               // \"standalone-free\", \"group-enterprise\", etc.
  name: string;                 // Display name
  type: \"standalone\"|\"group\";
  features: string[];           // Array of feature_ids from registry
  limits: Record<string, FeatureLimit>;
  role_overrides?: Record<string, string[]>; // Optional role restrictions per feature
}
```

### Limit Structure

```typescript
{
  value: number;                // Numeric limit
  period: \"day\"|\"month\"|\"term\"|\"year\";
  unit?: string;               // \"pages\", \"minutes\", \"messages\", etc.
}
```

### Standalone Plans

| Plan | Students | Storage | SMS/mo | OCR/mo | AI Speech/mo |
|------|----------|---------|--------|--------|--------------|
| Free | 100 | 5 GB | - | - | 120 min TTS |
| Basic | 500 | 20 GB | 500 | - | 180 min TTS+STT |
| Pro | 2,000 | 100 GB | 3,000 | 400 pages | 400 min TTS, 300 min STT |
| Enterprise | 10,000 | 500 GB | 10,000 | 1,500 pages | 600 min TTS, 400 min STT |

### Group Plans (Pooled Limits)

| Plan | Schools | Students | Storage | SMS/mo | OCR/mo |
|------|---------|----------|---------|--------|--------|
| Core | 10 | 5,000 | 200 GB | 5,000 | 1,000 pages |
| Standard | 50 | 25,000 | 1,000 GB | 30,000 | 3,000 pages |
| Enterprise | 500 | 100,000 | 5,000 GB | 100,000 | 10,000 pages |

---

## 3. Usage Tracking

**File**: `src/lib/features/usageTracking.ts`

### Database Tables

#### `usage_counters`
Current period usage for each feature.

```sql
{
  tenant_id: UUID,
  counter_key: TEXT,           -- Feature key (e.g., \"ai.ocr.marks\")
  period_start: TIMESTAMPTZ,
  period_end: TIMESTAMPTZ,
  current_value: INTEGER,
  period_type: TEXT,           -- \"day\", \"month\", \"term\", \"year\"
}
```

#### `usage_events`
Idempotency tracking to prevent double-counting.

```sql
{
  tenant_id: UUID,
  feature_key: TEXT,
  request_id: TEXT,            -- Unique per request
  increment: INTEGER
}
```

### Functions

```typescript
// Check if tenant has quota remaining
checkQuota(tenantId, featureKey, planCode, increment): QuotaCheckResult

// Increment usage atomically
incrementUsage(tenantId, featureKey, planCode, increment, requestId?): { success, error? }

// Get usage summary for dashboard
getUsageSummary(tenantId, planCode): Array<{ featureKey, current, limit, percentUsed }>

// Check if approaching limit (>80%)
isApproachingLimit(current, limit): boolean
```

### Period Boundaries

- **day**: 00:00 - 23:59 same day
- **month**: 1st to last day of month
- **term**: Approx 4-month blocks (0-3, 4-7, 8-11)
- **year**: Jan 1 - Dec 31

---

## 4. UI Enforcement

### Unified Feature Gate Component

**File**: `src/components/features/UnifiedFeatureGate.tsx`

Replaces all existing gate components (PlanGate, FeatureGuard, etc.).

```tsx
<UnifiedFeatureGate
  featureId=\"ai.ocr.marks\"
  checkQuota={true}
  currentUsage={250}
  showUpgradeCTA={true}
>
  <OCRButton />
</UnifiedFeatureGate>
```

**Props**:
- `featureId`: Feature ID from registry (required)
- `children`: Content to render if access granted
- `fallback`: Custom fallback UI (optional)
- `showUpgradeCTA`: Show upgrade prompt on denial (default: true)
- `checkQuota`: Check usage limits (default: false)
- `currentUsage`: Current usage value for quota check

**Checks Performed**:
1. Feature exists in registry
2. User's role is in `roles_allowed`
3. Tenant's plan includes the feature
4. Quota not exceeded (if `checkQuota=true`)

**Denial Messages**:
- `not_in_plan`: \"This feature is not included in your current plan.\"
- `role_denied`: \"Your role does not have access to this feature.\"
- `quota_exceeded`: \"Usage limit reached.\"

---

## 5. API/Edge Enforcement

### Middleware Pattern

```typescript
// In edge function or API route
import { checkQuota, incrementUsage } from \"@/lib/features/usageTracking\";
import { isPlanFeatureIncluded } from \"@/lib/features/planMatrix\";
import { isFeatureAllowedForRole } from \"@/lib/features/featureRegistry\";

async function handleOCRRequest(req) {
  const { tenantId, userId, planCode, role } = await getAuthContext(req);
  
  // 1. Check role
  if (!isFeatureAllowedForRole(\"ai.ocr.marks\", role)) {
    return Response.json(
      { error: \"Permission denied\", code: \"ROLE_DENIED\" },
      { status: 403 }
    );
  }
  
  // 2. Check plan
  if (!isPlanFeatureIncluded(planCode, \"ai.ocr.marks\")) {
    return Response.json(
      { error: \"Feature not in plan\", code: \"NOT_IN_PLAN\" },
      { status: 402 }
    );
  }
  
  // 3. Check quota
  const quota = await checkQuota(tenantId, \"ai.ocr.marks\", planCode, 1);
  if (!quota.allowed) {
    return Response.json(
      { error: quota.reason, code: \"QUOTA_EXCEEDED\", ...quota },
      { status: 402 }
    );
  }
  
  // 4. Process request
  const result = await processOCR(req.body);
  
  // 5. Increment usage
  await incrementUsage(tenantId, \"ai.ocr.marks\", planCode, 1, req.headers[\"x-request-id\"]);
  
  return Response.json(result);
}
```

### Error Codes

- **403 ROLE_DENIED**: User's role not allowed
- **403 NOT_IN_PLAN**: Feature not in tenant's plan
- **402 PLAN_LIMIT_REACHED**: Plan limit for feature
- **402 QUOTA_EXCEEDED**: Usage quota exceeded

---

## 6. AI Settings Page

**File**: `src/pages/settings/AISettings.tsx`

Tenant admins can:
- View AI features included in their plan
- Toggle features on/off (within plan limits)
- Set privacy preferences (student privacy mode, face blurring)
- Configure TTS/STT language preferences
- View current usage vs limits

### Database Table: `ai_settings`

```sql
{
  tenant_id: UUID,
  summaries_enabled: BOOLEAN,
  templates_enabled: BOOLEAN,
  heuristics_enabled: BOOLEAN,
  ocr_enabled: BOOLEAN,
  speech_enabled: BOOLEAN,
  study_aids_enabled: BOOLEAN,
  student_privacy_mode: BOOLEAN,
  default_tts_language: TEXT,
  default_stt_language: TEXT
}
```

---

## 7. Group vs Standalone

### Group-Only Features

These features only appear for Group plan tenants:

- `group.cross-school-directory`: View staff/students across schools
- `group.analytics`: Aggregated analytics across schools
- `group.centralized-billing`: Manage billing for all schools
- `group.cross-tenant-reports`: Generate multi-school reports

**Enforcement**: Features with `group_only: true` are excluded from all standalone plans.

### Pooled Limits (Group Plans)

For group plans, limits are **pooled across all schools** in the group:
- OCR pages: Shared quota
- TTS/STT minutes: Shared quota
- SMS/Email messages: Shared quota

**Implementation**: `usage_counters` tracks at the organization level, not per-school.

---

## 8. Adding a New Feature

### Step 1: Add to Feature Registry

```typescript
// src/lib/features/featureRegistry.ts

\"ai.new-feature\": {
  feature_id: \"ai.new-feature\",
  label: \"New AI Feature\",
  description: \"Description of what it does\",
  category: \"ai_analytics\",
  visibility: \"action\",
  processing: \"edge-local\",
  roles_allowed: [\"principal\", \"teacher\"],
  telemetry_keys: [\"ai.new-feature.uses\"],
}
```

### Step 2: Add to Plan Matrix

```typescript
// src/lib/features/planMatrix.ts

// Standalone Pro
features: [
  // ...existing features
  \"ai.new-feature\",
],
limits: {
  // ...existing limits
  \"ai.new-feature\": { value: 100, period: \"month\", unit: \"uses\" },
}
```

### Step 3: Gate UI

```tsx
<UnifiedFeatureGate 
  featureId=\"ai.new-feature\"
  checkQuota={true}
>
  <NewFeatureButton />
</UnifiedFeatureGate>
```

### Step 4: Enforce in API

```typescript
// In edge function
const quota = await checkQuota(tenantId, \"ai.new-feature\", planCode);
if (!quota.allowed) {
  return error(402, quota.reason);
}

// Process...

await incrementUsage(tenantId, \"ai.new-feature\", planCode, 1, requestId);
```

### Step 5: Add Tests

```typescript
// tests/entitlements/new-feature.test.ts
test(\"Pro plan can access new feature\", async () => {
  const result = await checkFeatureAccess(\"tenant-pro\", \"ai.new-feature\");
  expect(result.allowed).toBe(true);
});

test(\"Free plan cannot access new feature\", async () => {
  const result = await checkFeatureAccess(\"tenant-free\", \"ai.new-feature\");
  expect(result.allowed).toBe(false);
  expect(result.denialCode).toBe(\"not_in_plan\");
});
```

---

## 9. Testing Guidelines

### Unit Tests

Test entitlement resolver and quota calculator:

```typescript
// Feature in plan
expect(isPlanFeatureIncluded(\"standalone-pro\", \"ai.ocr.marks\")).toBe(true);

// Feature not in plan
expect(isPlanFeatureIncluded(\"standalone-free\", \"ai.ocr.marks\")).toBe(false);

// Role allowed
expect(isFeatureAllowedForRole(\"ai.ocr.marks\", \"teacher\")).toBe(true);

// Role denied
expect(isFeatureAllowedForRole(\"ai.ocr.marks\", \"parent\")).toBe(false);
```

### Integration Tests

Test API enforcement:

```typescript
// Should deny: not in plan
const res1 = await callAPI(\"/ai/ocr\", { tenantPlan: \"standalone-free\" });
expect(res1.status).toBe(402);
expect(res1.body.code).toBe(\"NOT_IN_PLAN\");

// Should deny: quota exceeded
const res2 = await callAPI(\"/ai/ocr\", { tenantPlan: \"standalone-pro\", usage: 400 });
expect(res2.status).toBe(402);
expect(res2.body.code).toBe(\"QUOTA_EXCEEDED\");

// Should allow
const res3 = await callAPI(\"/ai/ocr\", { tenantPlan: \"standalone-pro\", usage: 100 });
expect(res3.status).toBe(200);
```

### E2E Tests (Playwright)

```typescript
test(\"Standalone Free: cannot access OCR\", async ({ page }) => {
  await loginAs(\"tenant-free\", \"teacher\");
  await page.goto(\"/exam/ocr\");
  
  // Should see upgrade CTA
  await expect(page.getByText(\"Upgrade Required\")).toBeVisible();
  await expect(page.getByText(\"OCR Mark Sheets\")).toBeVisible();
});

test(\"Standalone Pro: can access OCR\", async ({ page }) => {
  await loginAs(\"tenant-pro\", \"teacher\");
  await page.goto(\"/exam/ocr\");
  
  // Should see feature
  await expect(page.getByRole(\"button\", { name: \"Upload\" })).toBeVisible();
});
```

---

## 10. Accessibility (a11y)

All AI features must be accessible:

- **Keyboard navigation**: All controls reachable via Tab/Enter
- **Screen reader**: ARIA labels, roles, live regions for status updates
- **Focus management**: Modals trap focus, dialogs return focus on close
- **Visual feedback**: Loading states, error messages, success confirmations
- **Touch targets**: Minimum 44×44 pixels on mobile

Example:

```tsx
<button
  aria-label=\"Generate flashcards from notes\"
  disabled={isGenerating}
>
  {isGenerating ? (
    <>
      <Loader2 className=\"animate-spin\" aria-hidden=\"true\" />
      <span className=\"sr-only\">Generating flashcards...</span>
    </>
  ) : (
    \"Generate Flashcards\"
  )}
</button>
```

---

## 11. Privacy & Data Safety

### AI Features: Local Only

All AI processing happens:
- **Browser-side** (TTS, STT, flashcards)
- **Edge functions** (summaries, templates) using Lovable AI

**No external AI services**. No OpenAI, no Anthropic, no Google Gemini API calls. Only local/edge compute.

### Student Privacy Mode

When `student_privacy_mode` is enabled:
- Blur faces in uploaded images
- Hide student names in projected views
- Show initials or IDs instead of full names

### Telemetry (Non-PII)

Usage tracking stores:
- Tenant ID
- Feature key
- Count/duration
- Period

**Never stored**:
- Student names
- Content of messages/documents
- Personal information

---

## 12. Troubleshooting

### Feature not appearing

1. Check registry: Is feature ID in `FEATURE_REGISTRY`?
2. Check plan: Is feature in tenant's plan `features` array?
3. Check role: Is user's role in feature's `roles_allowed`?
4. Check DB: Does tenant have `ai_settings` record with feature enabled?

### Quota issues

1. Check `usage_counters` table: Current usage vs limit
2. Check period boundaries: Is counter in correct period?
3. Check idempotency: Duplicate `request_id` in `usage_events`?

### Group features not showing

1. Check tenant type: Is `organization_id` set on tenant?
2. Check plan type: Is plan code `group-*`?
3. Check RLS: Does group dashboard query have proper joins?

---

## Summary

✅ **Feature Registry**: Single source of truth for all features  
✅ **Plan Matrix**: Maps plans to features + limits  
✅ **Usage Tracking**: Non-PII quota enforcement  
✅ **UI Enforcement**: `UnifiedFeatureGate` component  
✅ **API Enforcement**: Middleware checks in edge functions  
✅ **AI Features**: Local-only processing, plan-gated  
✅ **Group Plans**: Pooled limits, cross-school features  
✅ **Tests**: Unit, integration, E2E coverage  
✅ **Docs**: This file!

**Next Steps**: Import `UnifiedFeatureGate` in all protected routes/components and replace existing gate logic.
