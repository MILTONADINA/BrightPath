# Parent Onboarding Auto-Creation System

## Overview

This system automatically creates parent/guardian accounts when students are admitted to the school, streamlining the onboarding process for families.

---

## How It Works

### 1. Student Admission Trigger

When a student is created with guardian information (`guardian_email`, `guardian_name`, `guardian_phone`), the system:

1. **Checks if parent exists** by email
2. **Creates pending account** if new parent
3. **Links to student** if parent already exists
4. **Sends activation email** with unique token

### 2. Database Flow

```
Student Created (with guardian_email)
     ↓
Trigger: auto_create_parent_account()
     ↓
Check: Does parent email exist in profiles?
     ├─ YES → Link to student via student_guardians
     └─ NO  → Create pending_parent_accounts record
               ↓
          Generate activation_token
               ↓
          Queue activation email
               ↓
          Parent receives email with link:
          /onboarding/end-user?token=<UUID>
```

### 3. Parent Activation Flow

1. Parent clicks activation link in email
2. Redirected to `/onboarding/end-user?token=<activation_token>`
3. Goes through 6-step end user onboarding:
   - ✅ Activation (token verification)
   - ✅ Identity (password creation + MFA)
   - ✅ Profile (name, photo, bio)
   - ✅ Consent (terms, privacy, data processing)
   - ⏩ Preferences (notifications - skippable)
   - ⏩ Tour (platform tour - skippable)
4. Account activated and linked to student(s)

---

## Database Schema

### `pending_parent_accounts` Table

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `email` | TEXT | Parent email address |
| `full_name` | TEXT | Parent full name |
| `phone` | TEXT | Parent phone number |
| `relationship_to_student` | TEXT | Relationship (parent, guardian, etc.) |
| `student_id` | UUID | FK to students table |
| `tenant_id` | UUID | FK to tenants table |
| `activation_token` | UUID | Unique activation token |
| `activation_sent_at` | TIMESTAMPTZ | When email was sent |
| `activated_at` | TIMESTAMPTZ | When account was activated |
| `created_at` | TIMESTAMPTZ | Creation timestamp |
| `updated_at` | TIMESTAMPTZ | Last update timestamp |
| `expires_at` | TIMESTAMPTZ | Token expiration (7 days) |

**Unique Constraint**: `(email, tenant_id)` - One pending account per email per school

---

## Multi-Child Support

If a parent already has a pending account when a second student is added:

```sql
ON CONFLICT (email, tenant_id) 
DO UPDATE SET student_id = ...
```

The system updates the existing pending account rather than creating a duplicate. After activation, both students are linked to the parent.

---

## Backend Integration

### Sending Activation Emails

> **SUPERSEDED (preflight G1.5, 2026-11-26):** calling the `send_parent_activation_email` RPC directly through
> the Supabase SDK is a retired pattern, and no NestJS operation for it was
> found in `backend/src` or `apps/portal/src`. Parent/guardian invitations are
> not a FIRST_SCHOOL_PORTAL_V1 operation (`docs/product/owner-decisions/OWNER_DECISION_QUEUE.md`
> row 10: staff-only invitations). Clients never query Supabase tables, RPC, Edge Functions, Realtime or Storage directly for business data; portal reads go through `@brightpath/shared/api` and the same-origin `/api` BFF, and backend lists paginate through NestJS (at most 100 rows). Canonical: root `AGENTS.md` rule 3, `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md` INV-CONTRACT-012, `docs/architecture/specs/API_DESIGN_SPEC.md` §1 and ADR-005.

Call the `send_parent_activation_email` RPC function:

```typescript
const { data } = await supabase.rpc('send_parent_activation_email', {
  p_pending_id: '<pending_account_id>'
});

if (data.success) {
  // Send email using Resend API or edge function
  await sendEmail({
    to: data.email,
    subject: 'Activate Your Parent Portal Account',
    template: 'parent-activation',
    data: {
      name: data.name,
      activationLink: `https://brightpath.africa${data.activation_link}`,
      expiryDays: 7
    }
  });
}
```

### Processing Activation

When parent completes onboarding:

1. Verify `activation_token`
2. Create user account in `auth.users`
3. Create profile in `profiles` table
4. Move to student_guardians linking
5. Mark `activated_at` timestamp
6. Send welcome email

---

## Email Templates

### Activation Email

**Subject**: Your Child Has Been Admitted - Activate Your Parent Portal

**Body**:
```
Dear [Parent Name],

Great news! Your child has been admitted to [School Name].

To access the parent portal and stay connected with your child's education, please activate your account:

[Activate Account Button] → /onboarding/end-user?token=[TOKEN]

This link expires in 7 days.

Once activated, you'll be able to:
- View your child's academic progress
- Receive important school notifications
- Communicate with teachers
- Track attendance and assignments
- Make fee payments

Need help? Contact us at [school email]

Best regards,
[School Name] Team
```

---

## Security Considerations

1. **Token Expiration**: 7-day limit on activation links
2. **RLS Policies**: Only service role can access `pending_parent_accounts`
3. **Email Validation**: Emails are lowercased and trimmed
4. **Unique Constraints**: Prevents duplicate pending accounts
5. **Cascade Deletes**: If student deleted, pending account is also deleted

---

## Monitoring

### Check Pending Accounts

```sql
-- View all pending activations
SELECT 
  email,
  full_name,
  created_at,
  expires_at,
  activation_sent_at,
  CASE 
    WHEN expires_at < NOW() THEN 'Expired'
    WHEN activated_at IS NOT NULL THEN 'Activated'
    WHEN activation_sent_at IS NULL THEN 'Pending Email'
    ELSE 'Email Sent'
  END as status
FROM public.pending_parent_accounts
ORDER BY created_at DESC;
```

### Cleanup Expired Tokens

```sql
-- Delete expired unactivated accounts (older than 30 days)
DELETE FROM public.pending_parent_accounts
WHERE activated_at IS NULL
  AND expires_at < NOW() - INTERVAL '30 days';
```

---

## Testing

### Test Scenario 1: New Parent

1. Create student with guardian email
2. Verify pending_parent_accounts record created
3. Verify activation_token generated
4. Simulate email send
5. Use token to activate account
6. Verify student_guardians link created

### Test Scenario 2: Existing Parent

1. Create 1st student with guardian email → activate parent
2. Create 2nd student with same guardian email
3. Verify NO new pending account
4. Verify student_guardians link created directly
5. Verify parent can see both students in portal

### Test Scenario 3: Expired Token

1. Create pending account
2. Manually set `expires_at` to past
3. Attempt activation
4. Verify error message
5. Request new activation link

---

## Future Enhancements

1. **SMS Activation**: Option to send activation via SMS
2. **Multiple Languages**: Localized activation emails
3. **Custom Expiry**: School-configurable expiration times
4. **Batch Invitations**: Send activation for all pending parents at once
5. **Resend Logic**: Automatic resend if email bounces
6. **Analytics**: Track activation rates and times

---

## Migration Deployment

```bash
# Deploy the migration
npx supabase db push

# Verify table created
npx supabase db execute --sql "SELECT * FROM public.pending_parent_accounts LIMIT 1"

# Test trigger
npx supabase db execute --sql "
  INSERT INTO public.students (
    tenant_id, full_name, email, guardian_email, guardian_name, guardian_phone
  ) VALUES (
    '<tenant_id>', 'Test Student', 'student@test.com', 
    'parent@test.com', 'Test Parent', '+254722000000'
  );
"

# Check pending account created
npx supabase db execute --sql "SELECT * FROM public.pending_parent_accounts WHERE email = 'parent@test.com'"
```

---

**Status**: ✅ READY FOR PRODUCTION  
**Migration**: `20250120000004_parent_auto_creation.sql`  
**Documentation**: Complete
