-- =================================================================
-- CRITICAL FIX: Create profiles table + missing onboarding tables
-- =================================================================
-- Issue: The initial schema has 'users' table but onboarding needs 'profiles'
-- The Supabase auth.users is separate from application users
-- We need profiles that link to auth.users via ID

-- Create profiles table (links to Supabase auth.users)
CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    school_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
    full_name VARCHAR(255),
    email VARCHAR(255),
    phone VARCHAR(20),
    gender VARCHAR(20),
    avatar_url TEXT,
    status VARCHAR(50) DEFAULT 'active',
    onboarding_complete BOOLEAN DEFAULT FALSE,
    archived_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_tenant ON profiles(tenant_id);
CREATE INDEX IF NOT EXISTS idx_profiles_school ON profiles(school_id);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON profiles(email);

-- Fix user_roles to use auth user IDs
CREATE TABLE IF NOT EXISTS user_roles_new (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    school_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
    role VARCHAR(100) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, tenant_id, school_id, role)
);

-- Drop old user_roles if it exists and rename new one
DROP TABLE IF EXISTS user_roles CASCADE;
ALTER TABLE user_roles_new RENAME TO user_roles;

CREATE INDEX IF NOT EXISTS idx_user_roles_user ON user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_tenant ON user_roles(tenant_id);

-- Create onboarding_state table
CREATE TABLE IF NOT EXISTS onboarding_state (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    persona VARCHAR(50) NOT NULL,
    current_step INTEGER DEFAULT 1,
    total_steps INTEGER DEFAULT 11,
    completed_steps INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    skipped_steps INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    correlation_id UUID,
    metadata JSONB DEFAULT '{}'::jsonb,
    started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE,
    last_updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE(user_id, persona)
);

CREATE INDEX IF NOT EXISTS idx_onboarding_state_user ON onboarding_state(user_id);
CREATE INDEX IF NOT EXISTS idx_onboarding_state_tenant ON onboarding_state(tenant_id);

-- Create analytics_events table
CREATE TABLE IF NOT EXISTS analytics_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    event_type VARCHAR(100) NOT NULL,
    event_name VARCHAR(255) NOT NULL,
    properties JSONB DEFAULT '{}'::jsonb,
    session_id VARCHAR(255),
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analytics_events_tenant ON analytics_events(tenant_id);
CREATE INDEX IF NOT EXISTS idx_analytics_events_user ON analytics_events(user_id);
CREATE INDEX IF NOT EXISTS idx_analytics_events_type ON analytics_events(event_type);
CREATE INDEX IF NOT EXISTS idx_analytics_events_created ON analytics_events(created_at);

-- Create country_presets table
CREATE TABLE IF NOT EXISTS country_presets (
    id VARCHAR(2) PRIMARY KEY, -- ISO country code
    name VARCHAR(255) NOT NULL,
    currency VARCHAR(3) NOT NULL,
    timezone VARCHAR(100) NOT NULL,
    education_system VARCHAR(50),
    academic_year_start INTEGER CHECK (academic_year_start >= 1 AND academic_year_start <= 12),
    academic_year_end INTEGER CHECK (academic_year_end >= 1 AND academic_year_end <= 12),
    grading_system JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insert common African countries
INSERT INTO country_presets (id, name, currency, timezone, education_system, academic_year_start, academic_year_end) VALUES
('KE', 'Kenya', 'KES', 'Africa/Nairobi', '844', 1, 12),
('UG', 'Uganda', 'UGX', 'Africa/Kampala', '844', 2, 11),
('TZ', 'Tanzania', 'TZS', 'Africa/Dar_es_Salaam', '844', 1, 12),
('RW', 'Rwanda', 'RWF', 'Africa/Kigali', 'CBC', 1, 12),
('NG', 'Nigeria', 'NGN', 'Africa/Lagos', '654', 9, 7),
('ZA', 'South Africa', 'ZAR', 'Africa/Johannesburg', 'CAPS', 1, 12),
('EG', 'Egypt', 'EGP', 'Africa/Cairo', 'National', 9, 6),
('GH', 'Ghana', 'GHS', 'Africa/Accra', 'National', 9, 6)
ON CONFLICT (id) DO NOTHING;

-- Add missing columns to organizations if they don't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'organizations' AND column_name = 'parent_organization_id') THEN
        ALTER TABLE organizations ADD COLUMN parent_organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'organizations' AND column_name =' is_active') THEN
        ALTER TABLE organizations ADD COLUMN is_active BOOLEAN DEFAULT TRUE;
    END IF;
END $$;

-- Add missing columns to tenants if they don't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'tenants' AND column_name = 'is_active') THEN
        ALTER TABLE tenants ADD COLUMN is_active BOOLEAN DEFAULT TRUE;
    END IF;
END $$;

-- Enable RLS on new tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE onboarding_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;

-- Basic RLS policies (will be refined later)
CREATE POLICY "Users can view own profile" ON profiles
    FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" ON profiles
    FOR UPDATE USING (auth.uid() = id);

CREATE POLICY "System can insert profiles" ON profiles
    FOR INSERT WITH CHECK (true);

CREATE POLICY "Users can view own roles" ON user_roles
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "System can manage roles" ON user_roles
    FOR ALL USING (true);

CREATE POLICY "Users can view own onboarding" ON onboarding_state
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can update own onboarding" ON onboarding_state
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "System can insert onboarding" ON onboarding_state
    FOR INSERT WITH CHECK (true);

-- Grant permissions
GRANT ALL ON profiles TO authenticated;
GRANT ALL ON user_roles TO authenticated;
GRANT ALL ON onboarding_state TO authenticated;
GRANT ALL ON analytics_events TO authenticated;
GRANT SELECT ON country_presets TO authenticated;

COMMENT ON TABLE profiles IS 'User profiles linked to Supabase auth.users';
COMMENT ON TABLE user_roles IS 'User role assignments with tenant scoping';
COMMENT ON TABLE onboarding_state IS 'Tracks user onboarding progress';
COMMENT ON TABLE analytics_events IS 'Application analytics and tracking';
COMMENT ON TABLE country_presets IS 'Country-specific educational presets';


