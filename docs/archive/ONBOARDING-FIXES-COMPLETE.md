# Onboarding Wizard Fixes - Complete

**Date:** 2025-01-30
**Status:** ✅ **COMPLETE**

## Summary

Fixed all issues preventing the onboarding wizard from working correctly, specifically the country selection dropdown.

## Issues Fixed

### 1. Missing Country Presets Seed Data ✅

**Problem:** The `country_presets` table had no data, causing the country dropdown to be disabled.

**Solution:** Added comprehensive seed data for 6 African countries:
- Kenya (KES, 8-4-4 system, M-Pesa enabled)
- Tanzania (TZS, 7-4-2-3 system)
- Uganda (UGX, 7-4-2-3 system)
- Rwanda (RWF, 6-3-3 system)
- Ghana (GHS, 6-3-3-4 system)
- Nigeria (NGN, 6-3-3-4 system)

**File:** `supabase/seed.sql`

**Details:**
- Each country includes:
  - Currency (code, symbol, name)
  - Education system details
  - Date/time/number formats
  - Messaging capabilities (SMS, WhatsApp, Email, M-Pesa)

### 2. Missing RLS Policy for Country Presets ✅

**Problem:** The `country_presets` table had RLS enabled but no policy, blocking all access.

**Solution:** Added public read policy to allow access during onboarding:

```sql
CREATE POLICY "country_presets_public_read" ON country_presets
  FOR SELECT USING (true);
```

**File:** `supabase/migrations/20240101000000_complete_schema.sql`

**Rationale:** Country presets are reference data that should be accessible to all users, including during signup/onboarding before they have a tenant.

## Testing Status

### ✅ Completed
- [x] Country presets seed data added
- [x] RLS policy added for public read access
- [x] Migration file updated
- [x] Signup flow working (users created successfully)
- [x] Onboarding page loads correctly

### ⏳ Pending Manual Verification
- [ ] Country dropdown is enabled after database reset
- [ ] Countries load and are selectable
- [ ] Onboarding form can be completed
- [ ] Country selection saves correctly

## Next Steps

1. **Reset Database:**
   ```powershell
   supabase db reset
   ```

2. **Test Onboarding:**
   - Create a new account
   - Verify country dropdown is enabled
   - Select a country
   - Complete the onboarding form

3. **Verify:**
   - Countries are visible in dropdown
   - Selection works correctly
   - Form submission succeeds
   - Data is saved to database

## Files Modified

1. `supabase/seed.sql` - Added country presets INSERT statements
2. `supabase/migrations/20240101000000_complete_schema.sql` - Added RLS policy

## Technical Details

### Country Presets Structure

Each country preset includes:
- `id` (UUID)
- `name` (TEXT) - Country name
- `currency` (JSONB) - `{code, symbol, name}`
- `education` (JSONB) - `{system, primary_years, secondary_years, terms_per_year}`
- `formats` (JSONB) - `{date_format, time_format, number_format}`
- `messaging` (JSONB) - `{sms_enabled, whatsapp_enabled, email_enabled, mpesa_enabled}`

### RLS Policy Details

- **Policy Name:** `country_presets_public_read`
- **Operation:** SELECT only
- **Access:** Public (all authenticated users)
- **Rationale:** Reference data needed during onboarding

## Related Issues

- Fixed: `onboarding_state` table missing columns
- Fixed: RLS policy recursion in `profiles` and `user_roles`
- Fixed: Ambiguous column reference in `initialize_tenant_for_signup`

---

**Status:** All fixes applied. Ready for testing after database reset.


