# Verification Checklist

Use this checklist to verify the local setup is working correctly.

## Pre-Setup Verification

- [ ] Node.js 20+ installed (`node --version`)
- [ ] npm 9+ installed (`npm --version`)
- [ ] Supabase CLI installed (`supabase --version`)
- [ ] Docker Desktop installed and running
- [ ] Git installed

## Setup Verification

### 1. Supabase Setup

- [ ] Run `.\scripts\setup-local-supabase.ps1`
- [ ] Script completes without errors
- [ ] Supabase services are running (`supabase status`)
- [ ] `.env.local` file created with correct values
- [ ] Can access Supabase Studio at http://127.0.0.1:54323

### 2. Database Verification

- [ ] Migrations applied successfully
- [ ] Seed data loaded
- [ ] Can connect to database via Studio SQL Editor
- [ ] Core tables exist (tenants, profiles, schools, students, etc.)
- [ ] RLS policies are enabled

**Verify in Supabase Studio:**
```sql
-- Check tables exist
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;

-- Check RLS is enabled
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
AND rowsecurity = true;
```

### 3. Application Setup

- [ ] Dependencies installed (`npm install`)
- [ ] `.env.local` configured correctly
- [ ] Dev server starts (`npm run dev`)
- [ ] App loads at http://localhost:8080
- [ ] No console errors on initial load

### 4. Test User Creation

- [ ] Created auth users in Supabase Studio
- [ ] Created profiles for each role
- [ ] Assigned user roles
- [ ] Created student/staff records
- [ ] Can log in with test credentials

**Test Login:**
- [ ] Owner login works
- [ ] Principal login works
- [ ] Teacher login works
- [ ] Student login works
- [ ] Parent login works

### 5. Role Dashboards

- [ ] Owner dashboard loads (`/owner/dashboard`)
- [ ] Principal dashboard loads (`/principal/dashboard`)
- [ ] Admin dashboard loads (`/admin/dashboard`)
- [ ] Teacher home loads (`/teacher/home`)
- [ ] Finance dashboard loads (`/finance/dashboard`)
- [ ] Parent home loads (`/parent/home`)
- [ ] Student home loads (`/student/home`)
- [ ] Exam officer dashboard loads (`/exam/dashboard`)
- [ ] HOD dashboard loads (`/hod/dashboard`)
- [ ] Platform admin dashboard loads (`/platform-admin`)

### 6. Offline Functionality

- [ ] Service worker registers (DevTools → Application → Service Workers)
- [ ] Can mark attendance offline
- [ ] Can enter grades offline
- [ ] Can draft messages offline
- [ ] Data syncs when going back online
- [ ] Sync status indicator works

### 7. Test Suite

- [ ] Unit tests pass (`npm run test`)
- [ ] E2E tests pass (`npm run test:e2e`)
- [ ] Accessibility tests pass (`npm run test:a11y`)
- [ ] Type checking passes (`npm run typecheck`)
- [ ] Linting passes (`npm run lint`)
- [ ] Performance baseline runs (`npm run performance:baseline`)

### 8. Security Checks

- [ ] `npm audit` shows no vulnerabilities
- [ ] No hardcoded secrets in code
- [ ] Security headers configured (check in production)
- [ ] RLS policies prevent cross-tenant access

### 9. Documentation

- [ ] [LOCAL-SETUP.md](LOCAL-SETUP.md) - Complete
- [ ] [TESTING.md](TESTING.md) - All categories documented
- [ ] [SECURITY-TESTING.md](SECURITY-TESTING.md) - Complete
- [ ] [LOCAL-OFFLINE-TESTING.md](LOCAL-OFFLINE-TESTING.md) - Complete
- [ ] [TEST-USERS.md](TEST-USERS.md) - Complete

## Manual QA Checklist

While navigating the app, check for:

### Console Errors
- [ ] No React warnings
- [ ] No unhandled promise rejections
- [ ] No 4xx/5xx API errors
- [ ] No network request failures

### UI/UX
- [ ] Loading states visible
- [ ] Error messages are clear
- [ ] Empty states are helpful
- [ ] Navigation is intuitive
- [ ] Forms validate correctly
- [ ] Buttons are responsive

### Functionality
- [ ] Can create students
- [ ] Can mark attendance
- [ ] Can enter grades
- [ ] Can create invoices
- [ ] Can record payments
- [ ] Can send messages
- [ ] Can view reports/analytics

### Performance
- [ ] Pages load quickly (< 2s)
- [ ] Lists paginate correctly
- [ ] No memory leaks (check DevTools → Performance)
- [ ] Smooth scrolling and interactions

## Known Limitations

1. **Database Schema:** Initial migration includes ~30 core tables. Full schema (146 tables) should be pulled from production or extended incrementally.

2. **Email Confirmation:** Disabled for local testing. Enable in production by:
   - Setting `enable_confirmations = true` in `supabase/config.toml`
   - Uncommenting email checks in `ProtectedRoute.tsx` and `SchoolAdminSignup.tsx`

3. **Test Users:** Must be created manually via Supabase Studio after initial setup.

4. **Security Headers:** Configured in deployment configs. Verify in production.

## Success Criteria

✅ All items checked = Ready for development and testing

If any item fails:
1. Check the relevant documentation
2. Review error messages
3. Verify prerequisites are met
4. Check Supabase/Docker logs

## Getting Help

- Review [LOCAL-SETUP.md](LOCAL-SETUP.md) for detailed setup
- See [TESTING.md](TESTING.md) for testing documentation
- Check Supabase logs: `supabase logs`
- Check browser console for errors

