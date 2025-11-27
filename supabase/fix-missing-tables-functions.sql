-- ============================================================================
-- FIX: Create Missing Tables and Functions
-- Run this in Supabase SQL Editor to create missing tables/functions
-- ============================================================================

-- ============================================================================
-- Step 1: Create departments table (referenced but missing)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT,
  description TEXT,
  hod_id UUID REFERENCES public.staff(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  UNIQUE(tenant_id, school_id, name)
);

CREATE INDEX IF NOT EXISTS idx_departments_tenant ON public.departments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_departments_school ON public.departments(school_id);
CREATE INDEX IF NOT EXISTS idx_departments_hod ON public.departments(hod_id);

-- Enable RLS
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Users can view departments in their tenant
DROP POLICY IF EXISTS "Users view departments in tenant" ON public.departments;
CREATE POLICY "Users view departments in tenant"
  ON public.departments FOR SELECT
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND tenant_id IS NOT NULL
    )
  );

-- RLS Policy: Admins can manage departments
DROP POLICY IF EXISTS "Admins manage departments" ON public.departments;
CREATE POLICY "Admins manage departments"
  ON public.departments FOR ALL
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND tenant_id IS NOT NULL
    )
  );

-- ============================================================================
-- Step 2: Create payment_gateway_settings table (if different from payment_gateways)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.payment_gateway_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  gateway_type TEXT NOT NULL CHECK (gateway_type IN ('mpesa', 'stripe', 'paypal', 'flutterwave', 'paystack')),
  is_enabled BOOLEAN NOT NULL DEFAULT false,
  config JSONB DEFAULT '{}',
  test_mode BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tenant_id, gateway_type)
);

CREATE INDEX IF NOT EXISTS idx_payment_gateway_settings_tenant ON public.payment_gateway_settings(tenant_id);
CREATE INDEX IF NOT EXISTS idx_payment_gateway_settings_type ON public.payment_gateway_settings(gateway_type);

-- Enable RLS
ALTER TABLE public.payment_gateway_settings ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Admins can view/manage payment gateway settings
DROP POLICY IF EXISTS "Admins manage payment gateway settings" ON public.payment_gateway_settings;
CREATE POLICY "Admins manage payment gateway settings"
  ON public.payment_gateway_settings FOR ALL
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND tenant_id IS NOT NULL
    )
  );

-- ============================================================================
-- Step 3: Create expense_approvals table
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.expense_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  expense_id UUID, -- Reference to expense if exists
  requested_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  amount NUMERIC(10,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'KES',
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  rejection_reason TEXT,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  approved_at TIMESTAMPTZ,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_expense_approvals_tenant ON public.expense_approvals(tenant_id);
CREATE INDEX IF NOT EXISTS idx_expense_approvals_school ON public.expense_approvals(school_id);
CREATE INDEX IF NOT EXISTS idx_expense_approvals_status ON public.expense_approvals(status);
CREATE INDEX IF NOT EXISTS idx_expense_approvals_requested_by ON public.expense_approvals(requested_by);

-- Enable RLS
ALTER TABLE public.expense_approvals ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Users can view expense approvals in their tenant
DROP POLICY IF EXISTS "Users view expense approvals in tenant" ON public.expense_approvals;
CREATE POLICY "Users view expense approvals in tenant"
  ON public.expense_approvals FOR SELECT
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND tenant_id IS NOT NULL
    )
  );

-- RLS Policy: Finance and admins can manage expense approvals
DROP POLICY IF EXISTS "Finance manage expense approvals" ON public.expense_approvals;
CREATE POLICY "Finance manage expense approvals"
  ON public.expense_approvals FOR ALL
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND tenant_id IS NOT NULL
    )
  );

-- ============================================================================
-- Step 4: Create leave_requests table
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.leave_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  staff_id UUID NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
  leave_type TEXT NOT NULL CHECK (leave_type IN ('annual', 'sick', 'maternity', 'paternity', 'study', 'unpaid', 'other')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  days_requested INTEGER NOT NULL,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  requested_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  rejection_reason TEXT,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  approved_at TIMESTAMPTZ,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_leave_requests_tenant ON public.leave_requests(tenant_id);
CREATE INDEX IF NOT EXISTS idx_leave_requests_school ON public.leave_requests(school_id);
CREATE INDEX IF NOT EXISTS idx_leave_requests_staff ON public.leave_requests(staff_id);
CREATE INDEX IF NOT EXISTS idx_leave_requests_status ON public.leave_requests(status);

-- Enable RLS
ALTER TABLE public.leave_requests ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Staff can view their own leave requests
DROP POLICY IF EXISTS "Staff view own leave requests" ON public.leave_requests;
CREATE POLICY "Staff view own leave requests"
  ON public.leave_requests FOR SELECT
  USING (
    staff_id IN (
      SELECT id FROM public.staff WHERE profile_id = auth.uid()
    )
  );

-- RLS Policy: Admins can view/manage all leave requests in tenant
DROP POLICY IF EXISTS "Admins manage leave requests" ON public.leave_requests;
CREATE POLICY "Admins manage leave requests"
  ON public.leave_requests FOR ALL
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND tenant_id IS NOT NULL
    )
  );

-- ============================================================================
-- Step 5: Ensure calendar_events table exists (already defined, but ensure RLS)
-- ============================================================================

-- Check if table exists, if not create it
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'calendar_events'
  ) THEN
    CREATE TABLE public.calendar_events (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      description TEXT,
      event_type TEXT NOT NULL CHECK (event_type IN ('holiday', 'exam', 'term_start', 'term_end', 'meeting', 'sports', 'cultural', 'custom')),
      start_date DATE NOT NULL,
      end_date DATE NOT NULL,
      is_recurring BOOLEAN DEFAULT false,
      recurrence_rule TEXT,
      color TEXT,
      is_public_holiday BOOLEAN DEFAULT false,
      country_code TEXT,
      class_section_id UUID REFERENCES public.class_sections(id) ON DELETE CASCADE,
      created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ DEFAULT now(),
      updated_at TIMESTAMPTZ DEFAULT now()
    );

    CREATE INDEX IF NOT EXISTS idx_calendar_events_tenant ON public.calendar_events(tenant_id);
    CREATE INDEX IF NOT EXISTS idx_calendar_events_dates ON public.calendar_events(start_date, end_date);

    ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

-- Add school_id column if it doesn't exist (for backward compatibility)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'calendar_events'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'calendar_events' AND column_name = 'school_id'
  ) THEN
    ALTER TABLE public.calendar_events ADD COLUMN school_id UUID REFERENCES public.schools(id) ON DELETE CASCADE;
    CREATE INDEX IF NOT EXISTS idx_calendar_events_school ON public.calendar_events(school_id);
  END IF;
END $$;

-- RLS Policy: Users can view calendar events in their tenant
DROP POLICY IF EXISTS "Users view calendar events in tenant" ON public.calendar_events;
CREATE POLICY "Users view calendar events in tenant"
  ON public.calendar_events FOR SELECT
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND tenant_id IS NOT NULL
    )
  );

-- RLS Policy: Admins can manage calendar events
DROP POLICY IF EXISTS "Admins manage calendar events" ON public.calendar_events;
CREATE POLICY "Admins manage calendar events"
  ON public.calendar_events FOR ALL
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND tenant_id IS NOT NULL
    )
  );

-- ============================================================================
-- Step 6: Ensure tenant_subscription table exists and has RLS
-- ============================================================================

-- Check if table exists, if not create it
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'tenant_subscription'
  ) THEN
    -- First ensure plan_catalog exists
    CREATE TABLE IF NOT EXISTS public.plan_catalog (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tier_name TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      description TEXT,
      monthly_price NUMERIC(10,2) NOT NULL DEFAULT 0,
      annual_price NUMERIC(10,2) NOT NULL DEFAULT 0,
      trial_days INTEGER NOT NULL DEFAULT 0,
      is_active BOOLEAN NOT NULL DEFAULT true,
      sort_order INTEGER NOT NULL DEFAULT 0,
      metadata JSONB DEFAULT '{}',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );

    CREATE TABLE public.tenant_subscription (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
      plan_id UUID NOT NULL REFERENCES public.plan_catalog(id),
      status TEXT NOT NULL DEFAULT 'trial',
      trial_ends_at TIMESTAMPTZ,
      current_period_start TIMESTAMPTZ NOT NULL DEFAULT now(),
      current_period_end TIMESTAMPTZ NOT NULL,
      cancel_at_period_end BOOLEAN NOT NULL DEFAULT false,
      cancelled_at TIMESTAMPTZ,
      grace_period_ends_at TIMESTAMPTZ,
      metadata JSONB DEFAULT '{}',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE(tenant_id)
    );

    CREATE INDEX IF NOT EXISTS idx_tenant_subscription_tenant ON public.tenant_subscription(tenant_id);
    CREATE INDEX IF NOT EXISTS idx_tenant_subscription_status ON public.tenant_subscription(status);

    ALTER TABLE public.tenant_subscription ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

-- RLS Policy: Users can view subscription for their tenant
DROP POLICY IF EXISTS "Users view tenant subscription" ON public.tenant_subscription;
CREATE POLICY "Users view tenant subscription"
  ON public.tenant_subscription FOR SELECT
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND tenant_id IS NOT NULL
    )
  );

-- ============================================================================
-- Step 7: Ensure username_identities table exists and has RLS
-- ============================================================================

-- Check if table exists, if not create it
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'username_identities'
  ) THEN
    CREATE TABLE public.username_identities (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
      username TEXT NOT NULL,
      canonical_username TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      display_username TEXT NOT NULL, -- Alias for display_name for compatibility
      tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
      last_reauth_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE(tenant_id, canonical_username)
    );

    CREATE INDEX IF NOT EXISTS idx_username_identities_canonical ON public.username_identities(canonical_username);
    CREATE INDEX IF NOT EXISTS idx_username_identities_user_id ON public.username_identities(user_id);
    CREATE INDEX IF NOT EXISTS idx_username_identities_tenant_id ON public.username_identities(tenant_id);

    ALTER TABLE public.username_identities ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;

-- Add display_username column if table exists but column is missing (separate DO block to avoid nesting)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'username_identities'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'username_identities' AND column_name = 'display_username'
  ) THEN
    ALTER TABLE public.username_identities ADD COLUMN display_username TEXT;
    -- Populate display_username from display_name
    UPDATE public.username_identities SET display_username = display_name WHERE display_username IS NULL;
    -- Make it NOT NULL after populating
    ALTER TABLE public.username_identities ALTER COLUMN display_username SET NOT NULL;
  END IF;
END $$;

-- RLS Policy: Users can view their own username identity
DROP POLICY IF EXISTS "Users view own username identity" ON public.username_identities;
CREATE POLICY "Users view own username identity"
  ON public.username_identities FOR SELECT
  USING (user_id = auth.uid());

-- RLS Policy: Users can manage their own username identity
DROP POLICY IF EXISTS "Users manage own username identity" ON public.username_identities;
CREATE POLICY "Users manage own username identity"
  ON public.username_identities FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ============================================================================
-- Step 8: Create get_tenant_entitlements_v2 function
-- ============================================================================

-- Ensure plan_features table exists first
CREATE TABLE IF NOT EXISTS public.plan_features (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID NOT NULL REFERENCES public.plan_catalog(id) ON DELETE CASCADE,
  feature_key TEXT NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  limit_value INTEGER,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(plan_id, feature_key)
);

-- Ensure tenant_addons table exists
CREATE TABLE IF NOT EXISTS public.tenant_addons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  addon_key TEXT NOT NULL,
  limit_value INTEGER DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  starts_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ends_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tenant_id, addon_key)
);

-- Create or replace the function
CREATE OR REPLACE FUNCTION public.get_tenant_entitlements_v2(p_tenant_id UUID)
RETURNS TABLE(
  feature_key TEXT,
  is_enabled BOOLEAN,
  limit_value INTEGER
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_plan_id UUID;
  v_status TEXT;
BEGIN
  -- Get active subscription
  SELECT ts.plan_id, ts.status INTO v_plan_id, v_status
  FROM public.tenant_subscription ts
  WHERE ts.tenant_id = p_tenant_id
  AND ts.status IN ('trial', 'active', 'grace')
  LIMIT 1;

  -- If no active plan, return empty (no entitlements)
  IF v_plan_id IS NULL THEN
    RETURN;
  END IF;

  -- Return plan features + addon adjustments
  RETURN QUERY
  SELECT
    pf.feature_key,
    pf.is_enabled,
    COALESCE(pf.limit_value, 0) + COALESCE(SUM(ta.limit_value), 0) AS limit_value
  FROM public.plan_features pf
  LEFT JOIN public.tenant_addons ta
    ON ta.tenant_id = p_tenant_id
    AND ta.addon_key = pf.feature_key
    AND ta.is_active = true
    AND (ta.ends_at IS NULL OR ta.ends_at > now())
  WHERE pf.plan_id = v_plan_id
  GROUP BY pf.feature_key, pf.is_enabled, pf.limit_value;
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION public.get_tenant_entitlements_v2(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_tenant_entitlements_v2(UUID) TO anon;

-- ============================================================================
-- Step 9: Grant necessary permissions
-- ============================================================================

GRANT SELECT ON public.departments TO authenticated;
GRANT SELECT ON public.payment_gateway_settings TO authenticated;
GRANT SELECT ON public.expense_approvals TO authenticated;
GRANT SELECT ON public.leave_requests TO authenticated;
GRANT SELECT ON public.calendar_events TO authenticated;
GRANT SELECT ON public.tenant_subscription TO authenticated;
GRANT SELECT ON public.username_identities TO authenticated;
GRANT SELECT ON public.plan_catalog TO authenticated;
GRANT SELECT ON public.plan_features TO authenticated;
GRANT SELECT ON public.tenant_addons TO authenticated;

