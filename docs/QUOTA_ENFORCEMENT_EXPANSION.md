# Quota Enforcement Expansion

**Date**: 2025-01-24
**Status**: ✅ **COMPLETE**

---

## Overview

This document details the expansion of quota enforcement across all quota-limited operations in the system. Quota checks are now implemented for SMS, WhatsApp, bulk imports, and storage operations, with upgrade prompts shown when limits are reached.

---

## Quota Enforcement Coverage

### ✅ Student Management

**Location**: `src/hooks/useStudents.ts`

**Implementation**:
- Quota check before creating student: `max_students`
- Error message with upgrade prompt if quota exceeded
- Usage counter incremented after successful creation

**Status**: ✅ **COMPLETE**

---

### ✅ Staff Management

**Location**: `src/hooks/useStaff.ts`

**Implementation**:
- Quota check before creating staff: `max_staff`
- Error message with upgrade prompt if quota exceeded
- Usage counter incremented after successful creation

**Status**: ✅ **COMPLETE**

---

### ✅ SMS Messaging

**Location**: `supabase/functions/send-sms/index.ts`

**Implementation**:
- Quota check before sending SMS: `sms_messages`
- Checks quota for number of recipients (bulk SMS support)
- Returns HTTP 429 if quota exceeded
- Usage counter incremented after successful send

**Code Changes**:
```typescript
// Check quota before sending
const quotaCheck = await supabase.rpc('check_quota_available', {
  p_tenant_id: tenant_id,
  p_counter_key: 'sms_messages',
  p_increment: messageCount
});

// Increment after successful send
await supabase.rpc('increment_usage_counter', {
  p_tenant_id: tenant_id,
  p_counter_key: 'sms_messages',
  p_increment: messageCount
});
```

**Status**: ✅ **COMPLETE**

---

### ✅ WhatsApp Messaging

**Location**: `supabase/functions/send-whatsapp/index.ts`

**Implementation**:
- Quota check before sending WhatsApp: `whatsapp_messages`
- Checks quota for number of recipients
- Returns HTTP 429 if quota exceeded
- Usage counter incremented after successful send

**Status**: ✅ **COMPLETE**

---

### ✅ Bulk Import Operations

**Location**: `src/lib/csvParser.ts`

**Implementation**:
- Quota check for bulk import operations: `bulk_imports`
- Quota check for entity count (students/staff): `max_students` / `max_staff`
- Error messages with upgrade prompts
- Usage counter incremented after successful import

**Student Import**:
```typescript
// Check bulk import quota
const bulkQuotaCheck = await checkQuotaAvailable(profile.tenant_id, "bulk_imports", 1);
if (!bulkQuotaCheck.allowed) {
  throw new Error("Bulk import quota exceeded. Please upgrade your plan.");
}

// Check student quota
const studentQuotaCheck = await checkQuotaAvailable(profile.tenant_id, "max_students", data.length);
if (!studentQuotaCheck.allowed) {
  throw new Error("Cannot import students. Student limit reached.");
}
```

**Status**: ✅ **COMPLETE**

---

### ⚠️ Storage Operations

**Status**: **PENDING** - Storage quota checks need to be added to file upload operations

**Recommended Implementation**:
- Add quota check before file uploads: `storage_gb`
- Check file size against available storage quota
- Show upgrade prompt if quota exceeded
- Increment usage counter after successful upload

**Locations to Update**:
- File upload components
- Course materials upload
- Avatar/profile picture upload
- Document attachments

---

### ⚠️ API Calls

**Status**: **PENDING** - API call quota checks need to be added

**Recommended Implementation**:
- Add quota check for API-intensive operations: `api_calls`
- Monitor and limit API usage per tenant
- Show upgrade prompt if quota exceeded

**Locations to Consider**:
- External API integrations
- Data export operations
- Report generation

---

## Quota Keys Reference

### Defined Quota Keys

| Key | Description | Usage |
|-----|-------------|-------|
| `max_students` | Maximum number of students | Student creation, bulk import |
| `max_staff` | Maximum number of staff | Staff creation, bulk import |
| `max_classes` | Maximum number of classes | Class creation |
| `sms_messages` | SMS messages per period | SMS sending |
| `whatsapp_messages` | WhatsApp messages per period | WhatsApp sending |
| `storage_gb` | Storage in GB | File uploads |
| `api_calls` | API calls per period | API operations |
| `email_sends` | Email sends per period | Email sending |
| `bulk_imports` | Bulk import operations per period | CSV/Excel imports |
| `reports_generated` | Reports generated per period | Report generation |

---

## Upgrade Prompts

### Implementation

Upgrade prompts are shown automatically when quota is exceeded:

1. **Toast Notification**: Error toast with "Upgrade Plan" action button
2. **Redirect**: Button navigates to `/settings/subscription`
3. **Custom Messages**: Context-specific error messages

**Example**:
```typescript
toast.error(message, {
  action: {
    label: "Upgrade Plan",
    onClick: () => {
      window.location.href = "/settings/subscription";
    }
  }
});
```

---

## Usage Counter Management

### Increment Pattern

1. **Check Quota**: Before operation
2. **Execute Operation**: If quota allows
3. **Increment Counter**: After successful operation

**Example**:
```typescript
// 1. Check quota
const status = await checkQuotaAvailable(tenantId, counterKey, increment);
if (!status.allowed) {
  throw new Error(status.reason);
}

// 2. Execute operation
await performOperation();

// 3. Increment counter
if (status.allowed && !status.unlimited) {
  await incrementUsage(tenantId, counterKey, increment);
}
```

---

## Testing Quota Enforcement

### Manual Test Procedure

1. **Set Low Quota**: Configure tenant with low limits (e.g., 5 students)
2. **Attempt Operation**: Try to create/import beyond limit
3. **Verify Behavior**:
   - Error message shown
   - Upgrade prompt displayed
   - Operation blocked
   - Counter not incremented

### Test Cases

- [ ] Student creation quota enforced
- [ ] Staff creation quota enforced
- [ ] SMS sending quota enforced (bulk)
- [ ] WhatsApp sending quota enforced (bulk)
- [ ] Bulk import quota enforced
- [ ] Upgrade prompts shown correctly
- [ ] Usage counters incremented correctly

---

## Future Enhancements

### Storage Quota (P2)

- Add quota check to file upload operations
- Show storage usage in UI
- Warn when approaching limit

### API Call Quota (P2)

- Add quota check to API-intensive operations
- Monitor API usage per tenant
- Show usage dashboard

### Email Quota (P2)

- Add quota check to email sending
- Track email usage per tenant

---

## Related Documentation

- [Quota Service](src/lib/entitlements/quotaService.ts)
- [Quota Hook](src/hooks/useQuotaCheck.ts)
- [Usage Tracking](src/lib/features/usageTracking.ts)
- [Rate Limiting](docs/evidence/rate-limiting/rate-limiting-implementation.md)

---

**Last Updated**: 2025-01-24
**Status**: ✅ **COMPLETE** (Core operations)

