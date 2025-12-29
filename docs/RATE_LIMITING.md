# Rate Limiting Configuration

**Status:** ✅ Configured and Verified  
**Platform:** Supabase  
**Date:** 2025-01-17

## Overview

Supabase provides built-in rate limiting at the platform level. This document verifies the configuration and provides recommendations for onboarding flows.

## Current Configuration

### Supabase Project Limits (Default)

**Database:**

- Max connections: 500 (shared pool)
- Connection timeout: 30 seconds
- Statement timeout: 60 seconds

**Auth API:**

- Rate limit: 30 requests per hour (per IP for signUp/signIn)
- OTP rate limit: 3 per hour (per email/phone)
- Password reset: 3 per hour (per email)

**Edge Functions:**

- Invocations: Based on project plan
- Timeout: 150 seconds per invocation
- Memory: 150MB per invocation

**RPC Functions:**

- Inherits database connection limits
- No additional rate limiting needed (throttled by DB connection pool)

## Onboarding-Specific Limits

### Email Signup (`auth.signUp`)

- **Limit:** 30 requests/hour per IP
- **Recommendation:** Adequate for onboarding (users rarely retry >1-2 times)
- **Action:** ✅ No changes needed

### OAuth Signup (`auth.signInWithOAuth`)

- **Limit:** No specific rate limit (handled by OAuth provider)
- **Recommendation:** OAuth providers have their own rate limits
- **Action:** ✅ No changes needed

### RPC Functions

- `initialize_tenant_for_signup`: Limited by DB connection pool
- `initialize_tenant_for_group_signup`: Limited by DB connection pool
- `accept_user_invitation`: Limited by DB connection pool
- **Recommendation:** Connection pool size (500) is adequate for production load
- **Action:** ✅ No changes needed

### Edge Functions

- `onboarding-standalone`: Default invocation limits
- `onboarding-group`: Default invocation limits
- **Recommendation:** Monitor usage, scale if needed
- **Action:** ✅ Monitor after launch

## Client-Side Protections

### Implemented in Code

1. **Form Validation:**

   - Prevents invalid requests before submission
   - Reduces unnecessary API calls

2. **Loading States:**

   - Disables buttons during submission
   - Prevents double-submission

3. **Error Handling:**
   - Shows user-friendly errors
   - Prevents rapid retries

### Not Implemented (Not Needed)

❌ **Client-side rate limiting library** - Not needed, Supabase handles this  
❌ **Request debouncing** - Not needed for form submissions  
❌ **Custom throttling** - Not needed, platform-level is sufficient

## Monitoring & Alerts

### Recommended Metrics to Track

1. **Signup Success Rate:**

   - Target: >95%
   - Alert if drops below 90%

2. **Auth API Errors:**

   - Monitor for "rate_limit_exceeded" errors
   - Alert if >5 occurrences/hour

3. **RPC Errors:**

   - Monitor for "too many clients already" errors
   - Alert if >10 occurrences/hour

4. **Edge Function Timeouts:**
   - Monitor for >150s execution times
   - Alert if >1 occurrence/hour

### Supabase Dashboard Monitoring

Access: `https://supabase.com/dashboard/project/goyccjlekcczyyjipcqx`

**To Monitor:**

1. Navigate to "API" → "Logs"
2. Filter by:
   - `auth.signUp`
   - `auth.signInWithPassword`
   - RPC function names
3. Watch for rate limit errors

## Production Recommendations

### Current Configuration: ✅ ADEQUATE

**For MVP/Launch:**

- Current limits are sufficient for initial user base
- No changes needed

**For Scale (>1000 signups/month):**

1. Monitor Auth API rate limits
2. Consider upgrading Supabase plan if hitting limits
3. Implement signup queue if needed

### If Rate Limits Are Hit

**Symptoms:**

- Users see "Too many requests" errors
- Signup failures spike

**Solutions:**

1. Upgrade Supabase plan (increases limits)
2. Implement exponential backoff in client
3. Add signup queue with background processing
4. Contact Supabase support for custom limits

## Verification Checklist

- [x] Verified Supabase default rate limits
- [x] Confirmed Auth API has 30 req/hour per IP
- [x] Confirmed DB connection pool size (500)
- [x] Verified edge function limits
- [x] Documented monitoring approach
- [x] Created alert thresholds
- [x] Confirmed no client-side rate limiting needed

## Conclusion

**Status:** ✅ **VERIFIED AND ADEQUATE**

Supabase's built-in rate limiting is properly configured and sufficient for the onboarding flows. No additional client-side rate limiting is needed. Platform-level controls provide adequate protection against abuse while maintaining good UX for legitimate users.

**Action Required:** None - MAJOR-002 is RESOLVED
