-- Test Accounts Creation Script
-- This script creates test accounts for E2E testing
-- Run this in Supabase SQL Editor after creating auth users

-- Note: Auth users must be created first via Supabase Dashboard or signup flow
-- This script only creates profile records and assigns roles

-- ============================================================================
-- TEST PRINCIPAL ACCOUNT
-- ============================================================================
-- First create auth user via signup flow or dashboard, then run:

-- Update profile for principal (assuming auth user exists)
UPDATE profiles
SET
  full_name = 'Test Principal',
  role = 'principal',
  tenant_id = (SELECT id FROM tenants WHERE name = 'Test Academy' LIMIT 1)
WHERE email = 'principal.test@brightpath.test';

-- Assign principal role
INSERT INTO user_roles (user_id, role, tenant_id)
SELECT
  p.id,
  'principal',
  p.tenant_id
FROM profiles p
WHERE p.email = 'principal.test@brightpath.test'
ON CONFLICT DO NOTHING;

-- ============================================================================
-- TEST TEACHER ACCOUNT
-- ============================================================================
UPDATE profiles
SET
  full_name = 'Test Teacher',
  role = 'teacher',
  tenant_id = (SELECT tenant_id FROM profiles WHERE email = 'principal.test@brightpath.test' LIMIT 1)
WHERE email = 'teacher.test@brightpath.test';

INSERT INTO user_roles (user_id, role, tenant_id)
SELECT
  p.id,
  'teacher',
  p.tenant_id
FROM profiles p
WHERE p.email = 'teacher.test@brightpath.test'
ON CONFLICT DO NOTHING;

-- ============================================================================
-- TEST FINANCE OFFICER ACCOUNT
-- ============================================================================
UPDATE profiles
SET
  full_name = 'Test Finance Officer',
  role = 'finance_officer',
  tenant_id = (SELECT tenant_id FROM profiles WHERE email = 'principal.test@brightpath.test' LIMIT 1)
WHERE email = 'finance.test@brightpath.test';

INSERT INTO user_roles (user_id, role, tenant_id)
SELECT
  p.id,
  'finance_officer',
  p.tenant_id
FROM profiles p
WHERE p.email = 'finance.test@brightpath.test'
ON CONFLICT DO NOTHING;

-- ============================================================================
-- TEST PARENT ACCOUNT
-- ============================================================================
UPDATE profiles
SET
  full_name = 'Test Parent',
  role = 'parent',
  tenant_id = (SELECT tenant_id FROM profiles WHERE email = 'principal.test@brightpath.test' LIMIT 1)
WHERE email = 'parent.test@brightpath.test';

INSERT INTO user_roles (user_id, role, tenant_id)
SELECT
  p.id,
  'parent',
  p.tenant_id
FROM profiles p
WHERE p.email = 'parent.test@brightpath.test'
ON CONFLICT DO NOTHING;

-- ============================================================================
-- TEST STUDENT ACCOUNT
-- ============================================================================
UPDATE profiles
SET
  full_name = 'Test Student',
  role = 'student',
  tenant_id = (SELECT tenant_id FROM profiles WHERE email = 'principal.test@brightpath.test' LIMIT 1)
WHERE email = 'student.test@brightpath.test';

INSERT INTO user_roles (user_id, role, tenant_id)
SELECT
  p.id,
  'student',
  p.tenant_id
FROM profiles p
WHERE p.email = 'student.test@brightpath.test'
ON CONFLICT DO NOTHING;

-- ============================================================================
-- TEST PLATFORM ADMIN ACCOUNT
-- ============================================================================
UPDATE profiles
SET
  full_name = 'Test Platform Admin',
  role = 'platform_admin'
WHERE email = 'platform.admin@brightpath.test';

INSERT INTO platform_admins (user_id, admin_level, is_active)
SELECT
  p.id,
  'admin',
  true
FROM profiles p
WHERE p.email = 'platform.admin@brightpath.test'
ON CONFLICT (user_id) DO UPDATE SET is_active = true;

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================

-- Check all test accounts
SELECT
  email,
  full_name,
  role,
  tenant_id,
  (SELECT name FROM tenants WHERE id = profiles.tenant_id) as tenant_name
FROM profiles
WHERE email LIKE '%@brightpath.test'
ORDER BY email;

-- Check user roles
SELECT
  p.email,
  ur.role,
  t.name as tenant_name
FROM user_roles ur
JOIN profiles p ON ur.user_id = p.id
LEFT JOIN tenants t ON ur.tenant_id = t.id
WHERE p.email LIKE '%@brightpath.test'
ORDER BY p.email, ur.role;

