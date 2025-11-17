-- Create missing tables that are causing 404 errors
-- These tables are queried by the frontend but don't exist

BEGIN;

-- ============================================================================
-- 1. Create user_accessibility_preferences table
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.user_accessibility_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE CASCADE,

  -- Accessibility settings (matching useAccessibility.ts expectations)
  high_contrast boolean DEFAULT false,
  text_size text DEFAULT 'medium' CHECK (text_size IN ('small', 'medium', 'large', 'xlarge')),
  reduced_motion boolean DEFAULT false,

  -- Metadata
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),

  -- Unique constraint: one preference set per user
  UNIQUE(user_id)
);

-- RLS policies for user_accessibility_preferences
ALTER TABLE public.user_accessibility_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own accessibility preferences"
  ON public.user_accessibility_preferences FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert their own accessibility preferences"
  ON public.user_accessibility_preferences FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own accessibility preferences"
  ON public.user_accessibility_preferences FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_user_accessibility_prefs_user_id
  ON public.user_accessibility_preferences(user_id);

-- ============================================================================
-- 2. Create user_locale_preferences table
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.user_locale_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE CASCADE,

  -- Locale settings
  locale_code text NOT NULL DEFAULT 'en-US',
  date_format text DEFAULT 'YYYY-MM-DD',
  time_format text DEFAULT '24h',
  timezone text DEFAULT 'UTC',

  -- Metadata
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),

  -- Unique constraint: one preference set per user
  UNIQUE(user_id)
);

-- RLS policies for user_locale_preferences
ALTER TABLE public.user_locale_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own locale preferences"
  ON public.user_locale_preferences FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert their own locale preferences"
  ON public.user_locale_preferences FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update their own locale preferences"
  ON public.user_locale_preferences FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_user_locale_prefs_user_id
  ON public.user_locale_preferences(user_id);

-- ============================================================================
-- 3. Create supported_locales table
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.supported_locales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE CASCADE,

  -- Locale information
  locale_code text NOT NULL,
  locale_name text NOT NULL,
  is_default boolean DEFAULT false,
  is_active boolean DEFAULT true,

  -- Metadata
  created_at timestamp with time zone DEFAULT now(),

  -- Unique constraint: one locale per tenant
  UNIQUE(tenant_id, locale_code)
);

-- RLS policies for supported_locales
ALTER TABLE public.supported_locales ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view locales in their tenant"
  ON public.supported_locales FOR SELECT
  USING (
    tenant_id = public.get_user_tenant(auth.uid())
    OR tenant_id IS NULL -- Global locales
  );

CREATE POLICY "Admins can manage locales in their tenant"
  ON public.supported_locales FOR ALL
  USING (
    tenant_id = public.get_user_tenant(auth.uid())
    AND public.has_role(auth.uid(), 'admin'::app_role)
  );

-- Index for tenant lookups
CREATE INDEX IF NOT EXISTS idx_supported_locales_tenant_id
  ON public.supported_locales(tenant_id);

CREATE INDEX IF NOT EXISTS idx_supported_locales_active
  ON public.supported_locales(tenant_id, is_active)
  WHERE is_active = true;

-- Seed default global locales (available to all tenants)
INSERT INTO public.supported_locales (tenant_id, locale_code, locale_name, is_default, is_active)
VALUES
  (NULL, 'en-US', 'English (United States)', true, true),
  (NULL, 'en-GB', 'English (United Kingdom)', false, true),
  (NULL, 'sw-KE', 'Swahili (Kenya)', false, true),
  (NULL, 'sw-TZ', 'Swahili (Tanzania)', false, true),
  (NULL, 'fr-FR', 'French (France)', false, true),
  (NULL, 'pt-PT', 'Portuguese (Portugal)', false, true),
  (NULL, 'ar-SA', 'Arabic (Saudi Arabia)', false, true)
ON CONFLICT (tenant_id, locale_code) DO NOTHING;

-- ============================================================================
-- Verification
-- ============================================================================
DO $$
DECLARE
  accessibility_count INTEGER;
  locale_prefs_count INTEGER;
  supported_locales_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO accessibility_count
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'user_accessibility_preferences';

  SELECT COUNT(*) INTO locale_prefs_count
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'user_locale_preferences';

  SELECT COUNT(*) INTO supported_locales_count
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'supported_locales';

  IF accessibility_count = 0 THEN
    RAISE EXCEPTION 'Failed to create user_accessibility_preferences table';
  ELSE
    RAISE NOTICE '✓ user_accessibility_preferences table created';
  END IF;

  IF locale_prefs_count = 0 THEN
    RAISE EXCEPTION 'Failed to create user_locale_preferences table';
  ELSE
    RAISE NOTICE '✓ user_locale_preferences table created';
  END IF;

  IF supported_locales_count = 0 THEN
    RAISE EXCEPTION 'Failed to create supported_locales table';
  ELSE
    RAISE NOTICE '✓ supported_locales table created';
  END IF;
END $$;

COMMIT;

