# Guide: Creating Test Users

## Prerequisites

You need two pieces of information from your Supabase project:

1. **Supabase URL**: Your project URL (e.g., `https://xxxxx.supabase.co`)
2. **Service Role Key**: Admin key that bypasses RLS (found in Supabase Dashboard → Settings → API → `service_role` key)

⚠️ **Security Note**: The service role key has full database access. Never commit it to version control or expose it publicly.

## Getting Your Credentials

### Step 1: Get Supabase URL
1. Go to your Supabase Dashboard: https://app.supabase.com
2. Select your project
3. Go to **Settings** → **API**
4. Copy the **Project URL** (looks like `https://xxxxx.supabase.co`)

### Step 2: Get Service Role Key
1. In the same **Settings** → **API** page
2. Find the **service_role** key (under "Project API keys")
3. Click **Reveal** and copy the key (starts with `eyJ...`)

⚠️ **Warning**: This key bypasses all Row Level Security. Keep it secret!

## Option 1: Using Node.js Script (Recommended)

### Setup

```bash
# Set environment variables (Windows PowerShell)
$env:SUPABASE_URL="https://your-project.supabase.co"
$env:SUPABASE_SERVICE_ROLE_KEY="your-service-role-key-here"

# Or set them inline when running
$env:SUPABASE_URL="https://your-project.supabase.co"; $env:SUPABASE_SERVICE_ROLE_KEY="your-key"; npx tsx scripts/create-test-users.ts
```

### Run Script

```bash
npx tsx scripts/create-test-users.ts
```

This will create all 10 test users:
- ✅ Platform Admin
- ✅ Owner
- ✅ Principal
- ✅ Admin
- ✅ Exam Officer
- ✅ Finance
- ✅ HOD
- ✅ Teacher
- ✅ Parent
- ✅ Student

All users use password: `Test@2025!`

## Option 2: Manual Creation via Supabase Dashboard

If you prefer not to use the script, you can create users manually:

### Step 1: Create Auth Users

1. Go to Supabase Dashboard → **Authentication** → **Users**
2. Click **Add User** → **Create New User**
3. For each test user:
   - **Email**: Use the email from `docs/test-credentials.md`
   - **Password**: `Test@2025!`
   - **Auto Confirm User**: ✅ Check this
   - Click **Create User**

Repeat for all 10 users.

### Step 2: Create Profiles and Assign Roles

After creating auth users, run this SQL in Supabase SQL Editor:

```sql
-- Get the tenant and school IDs from the seed script
DO $$
DECLARE
  v_tenant_id UUID;
  v_school_id UUID;
BEGIN
  -- Get test tenant and school
  SELECT id INTO v_tenant_id FROM tenants WHERE name = 'Test Tenant' LIMIT 1;
  SELECT id INTO v_school_id FROM schools WHERE tenant_id = v_tenant_id AND name = 'Test School' LIMIT 1;

  -- Create profiles and assign roles for each user
  -- Replace USER_ID with actual auth user IDs from Authentication → Users

  -- Principal
  INSERT INTO profiles (id, tenant_id, school_id, full_name, email, phone)
  VALUES ('USER_ID_HERE', v_tenant_id, v_school_id, 'Dr. Principal Test', 'principal@test.schoolhub', '+254712000002')
  ON CONFLICT (id) DO UPDATE SET tenant_id = EXCLUDED.tenant_id, school_id = EXCLUDED.school_id;

  INSERT INTO user_roles (user_id, tenant_id, school_id, role)
  VALUES ('USER_ID_HERE', v_tenant_id, v_school_id, 'principal')
  ON CONFLICT DO NOTHING;

  -- Repeat for other users...
END $$;
```

**Note**: This is tedious. The Node.js script is much faster.

## Option 3: Using Supabase Edge Function

You can also create an Edge Function that uses the service role key internally. This is more secure than passing the key via environment variables.

## Verification

After creating users, verify they exist:

1. **Check Auth Users**: Supabase Dashboard → Authentication → Users
   - Should see 10 users with test emails

2. **Check Profiles**: Run in SQL Editor:
   ```sql
   SELECT email, full_name, tenant_id, school_id
   FROM profiles
   WHERE email LIKE '%@test.schoolhub'
   ORDER BY email;
   ```

3. **Check Roles**: Run in SQL Editor:
   ```sql
   SELECT p.email, ur.role
   FROM profiles p
   JOIN user_roles ur ON ur.user_id = p.id
   WHERE p.email LIKE '%@test.schoolhub'
   ORDER BY p.email, ur.role;
   ```

## Next Steps

After creating test users:

1. ✅ Test login for each role
2. ✅ Verify role-based access control
3. ✅ Test authenticated flows (see `docs/test-credentials.md`)
4. ✅ Run automated tests: `npx tsx scripts/test-authenticated-flows.ts`

## Troubleshooting

### "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY"
- Make sure you've set the environment variables
- On Windows PowerShell, use `$env:VARIABLE_NAME="value"`
- On Linux/Mac, use `export VARIABLE_NAME="value"`

### "Failed to create user: Email already exists"
- User already exists - this is fine, the script will use the existing user
- Or delete the user from Supabase Dashboard → Authentication → Users

### "Failed to create tenant: organization_id is required"
- Run `supabase/seed-test-users.sql` first to create the test organization/tenant/school

### "Permission denied" errors
- Make sure you're using the **service_role** key, not the anon key
- Service role key bypasses RLS and has full access

## Security Reminders

- ⚠️ Never commit service role keys to git
- ⚠️ Never expose service role keys in client-side code
- ⚠️ Use service role keys only in server-side scripts or Edge Functions
- ⚠️ Rotate service role keys if they're accidentally exposed

