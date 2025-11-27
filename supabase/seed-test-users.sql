-- ============================================================================
-- Test Users Creation Script
-- Run this in Supabase SQL Editor to create test accounts for all roles
--
-- Password for all users: Test@2025!
-- ============================================================================

-- Note: This script creates auth users and profiles
-- You may need to run parts of this via Supabase Admin API or Edge Function
-- if RLS policies prevent direct inserts

-- ============================================================================
-- Ensure initialize_communication_permissions function exists
-- This must be created BEFORE inserting tenants, as the trigger will call it
-- ============================================================================

CREATE OR REPLACE FUNCTION public.initialize_communication_permissions(p_tenant_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Default settings
  INSERT INTO communication_settings (tenant_id)
  VALUES (p_tenant_id)
  ON CONFLICT (tenant_id) DO NOTHING;

  -- Principal/Admin to everyone
  INSERT INTO communication_permissions (tenant_id, sender_role, recipient_role, can_send_direct, can_send_bulk)
  VALUES
    (p_tenant_id, 'principal', 'teacher', true, true),
    (p_tenant_id, 'principal', 'parent', true, true),
    (p_tenant_id, 'principal', 'student', true, true),
    (p_tenant_id, 'admin', 'teacher', true, true),
    (p_tenant_id, 'admin', 'parent', true, true),
    (p_tenant_id, 'admin', 'student', true, true)
  ON CONFLICT (tenant_id, sender_role, recipient_role) DO NOTHING;

  -- Teachers to their students and parents
  INSERT INTO communication_permissions (tenant_id, sender_role, recipient_role, can_send_direct, can_send_bulk, scope_restriction)
  VALUES
    (p_tenant_id, 'teacher', 'student', true, true, 'own_students'),
    (p_tenant_id, 'teacher', 'parent', true, true, 'own_students')
  ON CONFLICT (tenant_id, sender_role, recipient_role) DO NOTHING;

  -- HOD to teachers in department
  INSERT INTO communication_permissions (tenant_id, sender_role, recipient_role, can_send_direct, can_send_bulk, scope_restriction)
  VALUES
    (p_tenant_id, 'hod', 'teacher', true, true, 'department')
  ON CONFLICT (tenant_id, sender_role, recipient_role) DO NOTHING;

  -- Parents to class teacher and principal (requires settings check)
  INSERT INTO communication_permissions (tenant_id, sender_role, recipient_role, can_send_direct, can_send_bulk)
  VALUES
    (p_tenant_id, 'parent', 'teacher', true, false),
    (p_tenant_id, 'parent', 'principal', true, false)
  ON CONFLICT (tenant_id, sender_role, recipient_role) DO NOTHING;
END;
$$;

-- Ensure trigger function exists and can find the function
CREATE OR REPLACE FUNCTION public.trigger_initialize_communication_permissions()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.initialize_communication_permissions(NEW.id);
  RETURN NEW;
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.initialize_communication_permissions(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.trigger_initialize_communication_permissions() TO authenticated;

-- ============================================================================
-- Helper function to create a test user (if running as admin/service role)
-- ============================================================================

DO $$
DECLARE
  v_tenant_id UUID;
  v_school_id UUID;
  v_user_id UUID;
  v_org_id UUID;
BEGIN
  -- Step 1: Get or create test organization
  SELECT id INTO v_org_id FROM organizations WHERE name = 'Test Organization' LIMIT 1;

  IF v_org_id IS NULL THEN
    INSERT INTO organizations (name, currency)
    VALUES ('Test Organization', 'KES')
    RETURNING id INTO v_org_id;
    RAISE NOTICE 'Created organization: %', v_org_id;
  ELSE
    RAISE NOTICE 'Using existing organization: %', v_org_id;
  END IF;

  -- Step 2: Get or create test tenant (requires organization_id)
  SELECT id INTO v_tenant_id FROM tenants WHERE name = 'Test Tenant' LIMIT 1;

  IF v_tenant_id IS NULL THEN
    INSERT INTO tenants (name, organization_id, country_code, currency, tier, billing_cycle, institution_level)
    VALUES ('Test Tenant', v_org_id, 'KE', 'KES', 'gold'::tenant_tier, 'monthly'::billing_cycle, 'secondary'::institution_level)
    RETURNING id INTO v_tenant_id;
    RAISE NOTICE 'Created tenant: %', v_tenant_id;
  ELSE
    RAISE NOTICE 'Using existing tenant: %', v_tenant_id;
  END IF;

  -- Step 3: Get or create test school
  SELECT id INTO v_school_id FROM schools WHERE tenant_id = v_tenant_id AND name = 'Test School' LIMIT 1;

  IF v_school_id IS NULL THEN
    INSERT INTO schools (tenant_id, name, type)
    VALUES (v_tenant_id, 'Test School', 'secondary')
    RETURNING id INTO v_school_id;
    RAISE NOTICE 'Created school: %', v_school_id;
  ELSE
    RAISE NOTICE 'Using existing school: %', v_school_id;
  END IF;

  RAISE NOTICE 'Setup complete - Organization: %, Tenant: %, School: %', v_org_id, v_tenant_id, v_school_id;

  -- Note: Auth users must be created via Supabase Auth Admin API
  -- This SQL script only creates profiles and roles for existing auth users
  -- See scripts/create-test-users.ts for full user creation

END $$;

-- ============================================================================
-- Test User Credentials Summary
-- ============================================================================
--
-- All users use password: Test@2025!
--
-- Platform Admin:
--   Email: platform.admin@test.schoolhub
--   Password: Test@2025!
--
-- Owner:
--   Email: owner@test.schoolhub
--   Password: Test@2025!
--
-- Principal:
--   Email: principal@test.schoolhub
--   Password: Test@2025!
--
-- Admin:
--   Email: admin@test.schoolhub
--   Password: Test@2025!
--
-- Exam Officer:
--   Email: exam.officer@test.schoolhub
--   Password: Test@2025!
--
-- Finance:
--   Email: finance@test.schoolhub
--   Password: Test@2025!
--
-- HOD:
--   Email: hod@test.schoolhub
--   Password: Test@2025!
--
-- Teacher:
--   Email: teacher@test.schoolhub
--   Password: Test@2025!
--
-- Parent:
--   Email: parent@test.schoolhub
--   Password: Test@2025!
--
-- Student:
--   Email: student@test.schoolhub
--   Password: Test@2025!
--
-- ============================================================================
-- Instructions:
-- ============================================================================
-- 1. Use Supabase Admin API or Edge Function to create auth users
-- 2. Then run the profile/role assignment parts below
-- 3. Or use the Node.js script: npx tsx scripts/create-test-users.ts
--
-- ============================================================================

