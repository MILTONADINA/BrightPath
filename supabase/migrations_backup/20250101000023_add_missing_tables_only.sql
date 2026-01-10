-- =====================================================
-- Migration #23: Add Only Missing Tables Without Conflicts
-- =====================================================
-- Purpose: Create only tables that don't exist yet
-- Strategy: Skip tenants, organizations, staff (they exist)
--           Create only: message_templates, departments, grading_systems,
--                       bank_account_settings, notification_preferences
-- =====================================================

-- First, let's safely add missing columns to tenants (if needed)
DO $$ 
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'tenants') THEN
        -- Add missing columns to tenants
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='tenants' AND column_name='subscription_status') THEN
            ALTER TABLE tenants ADD COLUMN subscription_status TEXT DEFAULT 'active';
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='tenants' AND column_name='subscription_tier') THEN
            ALTER TABLE tenants ADD COLUMN subscription_tier TEXT DEFAULT 'trial';
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='tenants' AND column_name='max_schools') THEN
            ALTER TABLE tenants ADD COLUMN max_schools INTEGER DEFAULT 1;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='tenants' AND column_name='max_students') THEN
            ALTER TABLE tenants ADD COLUMN max_students INTEGER DEFAULT 100;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='tenants' AND column_name='max_staff') THEN
            ALTER TABLE tenants ADD COLUMN max_staff INTEGER DEFAULT 20;
        END IF;
    END IF;
END $$;

-- MESSAGE TEMPLATES TABLE (New table - should not exist)
CREATE TABLE IF NOT EXISTS message_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  subject TEXT,
  body TEXT NOT NULL,
  channel TEXT[] NOT NULL,
  variables TEXT[] NOT NULL,
  is_default BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  language TEXT DEFAULT 'en',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(tenant_id, name, language)
);

-- DEPARTMENTS TABLE (New table - should not exist)
CREATE TABLE IF NOT EXISTS departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  school_id UUID,
  name TEXT NOT NULL,
  code TEXT,
  description TEXT,
  head_of_department_id UUID,
  budget_allocated NUMERIC(12,2),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(tenant_id, name)
);

-- GRADING SYSTEMS TABLE (New table - should not exist)
CREATE TABLE IF NOT EXISTS grading_systems (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  system_type TEXT NOT NULL,
  is_active BOOLEAN DEFAULT true,
  is_default BOOLEAN DEFAULT false,
  min_score NUMERIC(5,2),
  max_score NUMERIC(5,2),
  passing_score NUMERIC(5,2),
  grade_ranges JSONB,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(tenant_id, system_type)
);

-- BANK ACCOUNT SETTINGS TABLE (New table - should not exist)
CREATE TABLE IF NOT EXISTS bank_account_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  school_id UUID,
  bank_name TEXT NOT NULL,
  account_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  branch_name TEXT,
  branch_code TEXT,
  swift_code TEXT,
  currency TEXT NOT NULL DEFAULT 'KES',
  is_active BOOLEAN DEFAULT true,
  is_primary BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(tenant_id, account_number)
);

-- NOTIFICATION PREFERENCES TABLE (New table - should not exist)
CREATE TABLE IF NOT EXISTS notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email_enabled BOOLEAN DEFAULT true,
  sms_enabled BOOLEAN DEFAULT true,
  push_enabled BOOLEAN DEFAULT true,
  whatsapp_enabled BOOLEAN DEFAULT false,
  grade_notifications BOOLEAN DEFAULT true,
  attendance_notifications BOOLEAN DEFAULT true,
  fee_notifications BOOLEAN DEFAULT true,
  announcement_notifications BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id)
);

-- CREATE INDEXES
CREATE INDEX IF NOT EXISTS idx_message_templates_tenant ON message_templates(tenant_id);
CREATE INDEX IF NOT EXISTS idx_departments_tenant ON departments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_grading_systems_tenant ON grading_systems(tenant_id);
CREATE INDEX IF NOT EXISTS idx_bank_account_settings_tenant ON bank_account_settings(tenant_id);
CREATE INDEX IF NOT EXISTS idx_notification_preferences_user ON notification_preferences(user_id);

-- RPC FUNCTION
CREATE OR REPLACE FUNCTION get_imported_staff_without_auth(p_tenant_id UUID)
RETURNS TABLE (id UUID, full_name TEXT, email TEXT, phone TEXT, role TEXT, created_at TIMESTAMPTZ)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT p.id, p.full_name, p.email, p.phone, ur.role, p.created_at
  FROM profiles p
  INNER JOIN user_roles ur ON p.id = ur.user_id
  LEFT JOIN auth.users au ON p.id = au.id  
  WHERE p.tenant_id = p_tenant_id AND au.id IS NULL
    AND ur.role IN ('teacher', 'admin', 'principal', 'hod', 'exam_officer', 'finance', 'school_admin')
  ORDER BY p.created_at DESC;
END;
$$;

-- ENABLE RLS
ALTER TABLE message_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE grading_systems ENABLE ROW LEVEL SECURITY;
ALTER TABLE bank_account_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;

-- CREATE RLS POLICIES (with existence checks)
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'message_templates' AND policyname = 'message_templates_tenant_isolation') THEN
    CREATE POLICY message_templates_tenant_isolation ON message_templates
      FOR ALL USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'departments' AND policyname = 'departments_tenant_isolation') THEN
    CREATE POLICY departments_tenant_isolation ON departments
      FOR ALL USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'grading_systems' AND policyname = 'grading_systems_tenant_isolation') THEN
    CREATE POLICY grading_systems_tenant_isolation ON grading_systems
      FOR ALL USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'bank_account_settings' AND policyname = 'bank_account_settings_tenant_isolation') THEN
    CREATE POLICY bank_account_settings_tenant_isolation ON bank_account_settings
      FOR ALL USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'notification_preferences' AND policyname = 'notification_preferences_user_isolation') THEN
    CREATE POLICY notification_preferences_user_isolation ON notification_preferences
      FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
  END IF;
END $$;


