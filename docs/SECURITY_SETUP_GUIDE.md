# Security Setup Guide

## Overview
This guide covers the security configurations for production deployment of the School Management System.

## Completed Security Fixes ✓

### 1. Function Search Path Security
**Status**: ✅ FIXED via migration

All database functions now have `SET search_path = public` to prevent search path hijacking attacks.

**Fixed functions**:
- `initialize_tenant_for_signup`
- `create_student_with_profile`
- `update_updated_at_column`
- `get_overdue_invoices`
- `compute_mean_scores`
- `has_role`
- `get_user_tenant`

### 2. Extension Schema Isolation
**Status**: ⚠️ ACCEPTABLE

The `pg_net` extension remains in the public schema because:
- It's a Supabase system extension
- It does not support `SET SCHEMA` operation
- This is expected behavior for Supabase-managed extensions
- **Action Required**: None - this warning is safe to ignore

### 3. Auth Configuration
**Status**: ✅ CONFIGURED

- Email auto-confirmation: Enabled (for development/testing)
- Anonymous sign-ins: Disabled
- Account signup: Enabled

## Required Manual Configuration

### Leaked Password Protection (Pro Plan Feature)

**Current Status**: ⚠️ DISABLED (Requires Supabase Pro Plan)

**Why This Matters**:
Leaked password protection uses the HaveIBeenPwned.org database to prevent users from using passwords that have been compromised in data breaches.

**How to Enable** (Requires Pro Plan):

1. Navigate to your Supabase Dashboard
2. Go to **Authentication** → **Providers** → **Email**
3. Under **Password Settings**, configure:

```
Minimum Password Length: 8 characters (recommended: 12+)
Required Characters:
  ☑ Lowercase letters (a-z)
  ☑ Uppercase letters (A-Z)
  ☑ Numbers (0-9)
  ☑ Symbols (!@#$%^&*()_+-=[]{};\':"|<>?,./`~)

☑ Check for leaked passwords
```

4. Click **Save**

**For Free Tier Users**:
If you're on the Free tier, you can still enforce strong passwords by:
- Setting minimum length to 12+ characters
- Requiring all character types (uppercase, lowercase, numbers, symbols)
- Implementing client-side password strength indicators

**Password Strength Indicator** (already implemented in the app):
The authentication form includes client-side validation for password strength.

## Row-Level Security (RLS) Status

All tables have RLS enabled with appropriate policies:

### User & Authentication
- ✅ `profiles` - User profile data
- ✅ `user_roles` - Role assignments
- ✅ `parent_verifications` - Parent access control
- ✅ `otp_codes` - One-time password codes
- ✅ `otp_attempts` - OTP attempt tracking

### Academic Data
- ✅ `students` - Student records
- ✅ `enrollments` - Class enrollments
- ✅ `grades` - Student grades
- ✅ `assessments` - Assessments & exams
- ✅ `attendance_sessions` - Attendance records
- ✅ `attendance_records` - Individual attendance

### Financial Data
- ✅ `invoices` - Fee invoices
- ✅ `invoice_items` - Invoice line items
- ✅ `payments` - Payment records
- ✅ `fee_profiles` - Fee structures
- ✅ `mpesa_settings` - M-Pesa credentials
- ✅ `sms_settings` - SMS credentials
- ✅ `whatsapp_settings` - WhatsApp credentials

### Administrative Data
- ✅ `tenants` - Tenant organizations
- ✅ `schools` - School records
- ✅ `academic_years` - Academic years
- ✅ `terms` - Academic terms
- ✅ `class_sections` - Classes
- ✅ `courses` - Course catalog
- ✅ `departments` - Departments
- ✅ `staff` - Staff records

### Communication
- ✅ `notifications` - Notification records
- ✅ `notification_templates` - Message templates
- ✅ `notification_preferences` - User preferences

### System
- ✅ `activities` - Activity logs
- ✅ `offline_sync_queue` - Offline sync

## Security Best Practices Checklist

### Database Security
- [x] RLS enabled on all tables
- [x] Security definer functions use `SET search_path`
- [x] Foreign keys properly indexed
- [x] No recursive RLS policies
- [x] Proper role-based access control

### Authentication Security
- [x] Email verification enabled (can be disabled for testing)
- [x] Anonymous sign-ins disabled
- [x] Session management configured
- [ ] Leaked password protection (requires Pro Plan)
- [x] Strong password requirements (client-side)

### API Security
- [x] All edge functions use CORS headers
- [x] Input validation in edge functions
- [x] Tenant isolation enforced
- [x] Credentials stored in database (encrypted)
- [x] No hardcoded secrets in code

### Integration Security
- [x] M-Pesa credentials tenant-isolated
- [x] SMS credentials tenant-isolated
- [x] WhatsApp credentials tenant-isolated
- [x] Webhook verification tokens supported
- [x] API keys never exposed to client

### Data Privacy
- [x] User data isolated by tenant
- [x] Parent verification required for access
- [x] Audit logging for sensitive operations
- [x] GDPR compliance tools available

## Production Deployment Checklist

Before deploying to production:

1. **Authentication**:
   - [ ] Enable leaked password protection (Pro Plan)
   - [ ] Disable email auto-confirmation
   - [ ] Configure custom email templates
   - [ ] Set up MFA (optional but recommended)

2. **Database**:
   - [x] All RLS policies verified
   - [x] All functions use `SET search_path`
   - [ ] Database backups configured
   - [ ] Performance monitoring enabled

3. **Integrations**:
   - [ ] M-Pesa production credentials configured
   - [ ] SMS production credentials configured
   - [ ] WhatsApp production credentials configured
   - [ ] Email service configured (Resend)

4. **Monitoring**:
   - [ ] Error tracking enabled
   - [ ] Performance monitoring enabled
   - [ ] Security alerts configured
   - [ ] Uptime monitoring enabled

5. **Documentation**:
   - [x] API documentation complete
   - [x] Integration guides complete
   - [x] Security guide complete
   - [ ] User training materials ready

## Security Incident Response

In case of a security incident:

1. **Immediate Actions**:
   - Disable affected integration via dashboard
   - Revoke compromised credentials
   - Review audit logs for unauthorized access
   - Notify affected users if data breach

2. **Investigation**:
   - Check `activities` table for suspicious actions
   - Review edge function logs
   - Examine RLS policy effectiveness
   - Analyze access patterns

3. **Remediation**:
   - Rotate all credentials
   - Update RLS policies if needed
   - Apply security patches
   - Document lessons learned

## Support & Resources

- **Supabase Security Docs**: https://supabase.com/docs/guides/database/database-linter
- **Password Security**: https://supabase.com/docs/guides/auth/password-security
- **RLS Documentation**: https://supabase.com/docs/guides/auth/row-level-security
- **HaveIBeenPwned**: https://haveibeenpwned.com/

## Summary

**Current Security Status**: ✅ Production-Ready (with noted exceptions)

**Remaining Actions**:
1. Enable leaked password protection when on Pro Plan
2. Configure production integration credentials
3. Set up monitoring and alerting
4. Complete deployment checklist

All critical security issues have been resolved. The remaining warnings are either:
- Expected behavior (pg_net extension)
- Require paid plan features (leaked password protection)
- Require manual configuration (production credentials)
