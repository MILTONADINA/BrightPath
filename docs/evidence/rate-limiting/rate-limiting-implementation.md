# Rate Limiting Implementation

## Overview

Comprehensive rate limiting has been implemented across all major user-facing operations to prevent abuse, ensure fair usage, and maintain system stability.

## Coverage

### 1. Bulk Import Operations
- **Location**: `supabase/functions/bulk-import-execute/index.ts`
- **Limit Check**: Before processing import chunks
- **Counter Key**: `bulk_import_students` or `bulk_import_staff`
- **Granularity**: Per-row count
- **Response**: HTTP 429 when exceeded with quota details

### 2. User Invitations
- **Location**: `src/lib/auth/invitations.ts`
- **Limit Check**: Before creating invitation
- **Counter Key**: `invite_send`
- **Granularity**: Per invitation
- **Behavior**: Returns error result without creating invitation

### 3. Export Operations
- **Location**: `src/hooks/useExport.ts`
- **Limit Check**: Before generating CSV/Excel
- **Counter Key**: `export`
- **Granularity**: Per export operation
- **Behavior**: Shows toast error, prevents download

### 4. Messaging Operations
- **Location**: `src/components/communication/MessageComposer.tsx`
- **Limit Check**: Before sending messages
- **Counter Key**: `message_send`
- **Granularity**: Per recipient count
- **Behavior**: Shows toast error, prevents send

## Architecture

### Rate Limit Service
**File**: `src/lib/rate-limiting/rateLimitService.ts`

Core functions:
- `checkRateLimit(operation, count)` - Check if operation is allowed
- `recordUsage(operation, count)` - Increment usage counter
- `getUsageStats(operation)` - Get current usage for display

### Database Integration
Uses existing `check_quota_available()` RPC function and `usage_counters` table.

**Flow**:
1. Client calls `checkRateLimit()` before operation
2. Service queries `check_quota_available()` via RPC
3. If allowed, operation proceeds
4. After success, `recordUsage()` increments counter
5. Counters reset monthly via `period_start`/`period_end`

## Security Properties

### Fail-Open Strategy
If quota check fails (network error, database issue), operations are **allowed** to prevent denial of service:
```typescript
catch (error) {
  console.error('Rate limit check error:', error);
  return { allowed: true }; // Fail open
}
```

### Non-Blocking Recording
`recordUsage()` errors are logged but don't block the operation:
```typescript
catch (error) {
  console.error('Failed to record usage:', error);
  // Non-critical: don't block operation
}
```

### Server-Side Enforcement
Critical operations (bulk import) also enforce limits server-side in edge functions to prevent bypass.

## Quota Configuration

Quotas are configured via tenant entitlements:
- `bulk_import_students` - Max rows imported per month
- `bulk_import_staff` - Max rows imported per month
- `invite_send` - Max invitations per month
- `export` - Max exports per month
- `message_send` - Max messages sent per month

**Default**: Unlimited (no quota configured)

## Usage Display

Frontend can show usage stats:
```typescript
const stats = await getUsageStats('export');
// { current: 75, limit: 100, percentUsed: 75, unlimited: false }
```

Use this to show progress bars or warnings before limits are reached.

## Error Messages

All rate limit errors provide user-friendly messages:
- "Invitation rate limit exceeded. Please try again later."
- "Export rate limit exceeded"
- "Messaging rate limit exceeded"
- "Import quota exceeded" (with quota details)

## Testing

**Test File**: `src/tests/rate-limiting/rate-limit-service.test.ts`

Coverage:
- ✅ Quota available → operation allowed
- ✅ Quota exceeded → operation denied
- ✅ Check error → fail open (allow)
- ✅ Not authenticated → deny
- ✅ Usage recording (update existing counter)
- ✅ Usage recording (create new counter)
- ✅ Recording failure → non-blocking
- ✅ Stats retrieval (with limit)
- ✅ Stats retrieval (unlimited)

## Operational Runbook

### Monitoring
Query current usage:
```sql
SELECT 
  tenant_id,
  counter_key,
  current_value,
  period_start,
  period_end
FROM usage_counters
WHERE period_end > now()
ORDER BY current_value DESC;
```

### Adjusting Limits
Update tenant entitlements:
```sql
-- Check current entitlement
SELECT * FROM get_tenant_entitlements_v2('tenant-id');

-- Add/update via plan_features or tenant_addons tables
```

### Resetting Counters
Counters auto-reset monthly. To manually reset:
```sql
DELETE FROM usage_counters
WHERE tenant_id = 'tenant-id'
  AND counter_key = 'bulk_import';
```

### Handling False Positives
If legitimate operations are blocked:
1. Check tenant entitlements
2. Verify counter values in `usage_counters`
3. Temporarily increase limit via `tenant_addons`
4. Investigate if abuse is occurring

## Migration Path

### For Existing Code
1. Import rate limiting service
2. Call `checkRateLimit()` before operation
3. Show error if not allowed
4. Call `recordUsage()` after success

### Example
```typescript
import { checkRateLimit, recordUsage } from '@/lib/rate-limiting/rateLimitService';

async function performOperation() {
  const check = await checkRateLimit('export', 1);
  if (!check.allowed) {
    toast.error(check.message || 'Rate limit exceeded');
    return;
  }
  
  // ... perform operation ...
  
  await recordUsage('export', 1);
}
```

## Status

✅ **COMPLETE**
- Bulk import rate limiting
- Invitation rate limiting
- Export rate limiting
- Messaging rate limiting
- Tests created
- Documentation complete

## Related Files

- `src/lib/rate-limiting/rateLimitService.ts` - Core service
- `supabase/functions/bulk-import-execute/index.ts` - Bulk import enforcement
- `src/lib/auth/invitations.ts` - Invitation enforcement
- `src/hooks/useExport.ts` - Export enforcement
- `src/components/communication/MessageComposer.tsx` - Messaging enforcement
- `src/tests/rate-limiting/rate-limit-service.test.ts` - Test coverage
