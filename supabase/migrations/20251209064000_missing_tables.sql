-- Deep Compatibility Fixes: Missing Tables Migration
-- Adds tables referenced by hooks but missing from schema

-- =====================================================
-- 1. User Security Settings Table
-- For useSecuritySettings.ts hook
-- =====================================================

CREATE TABLE IF NOT EXISTS "public"."user_security_settings" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "user_id" uuid NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "two_factor_enabled" boolean DEFAULT false,
    "two_factor_method" text CHECK (two_factor_method IN ('sms', 'email', 'authenticator')),
    "backup_codes" text[],
    "recovery_email" text,
    "recovery_phone" text,
    "password_last_changed" timestamptz,
    "login_notifications" boolean DEFAULT true,
    "session_timeout_minutes" integer DEFAULT 60,
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now(),
    CONSTRAINT "unique_user_security_settings" UNIQUE ("user_id")
);

ALTER TABLE "public"."user_security_settings" OWNER TO "postgres";

-- =====================================================
-- 2. Resource Permissions Table (for library/shared resources)
-- For useSharedResources.ts hook
-- =====================================================

CREATE TABLE IF NOT EXISTS "public"."resource_permissions" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "resource_id" uuid NOT NULL REFERENCES "public"."library_books"("id") ON DELETE CASCADE,
    "permission_type" text NOT NULL CHECK (permission_type IN ('view', 'download', 'borrow')),
    "target_type" text NOT NULL CHECK (target_type IN ('all', 'class', 'grade', 'department', 'user')),
    "target_id" uuid, -- ID of class, grade, department, or user (null if target_type='all')
    "granted_by" uuid REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
    "expires_at" timestamptz,
    "created_at" timestamptz DEFAULT now(),
    CONSTRAINT "unique_resource_permission" UNIQUE ("resource_id", "target_type", "target_id", "permission_type")
);

ALTER TABLE "public"."resource_permissions" OWNER TO "postgres";

-- =====================================================
-- 3. Resource Usage Log Table
-- For useSharedResources.ts hook - tracks resource access
-- =====================================================

CREATE TABLE IF NOT EXISTS "public"."resource_usage_log" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "resource_id" uuid NOT NULL REFERENCES "public"."library_books"("id") ON DELETE CASCADE,
    "user_id" uuid NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "action" text NOT NULL CHECK (action IN ('view', 'download', 'borrow', 'return', 'reserve')),
    "device_info" jsonb,
    "ip_address" text,
    "created_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."resource_usage_log" OWNER TO "postgres";

-- =====================================================
-- 4. Indexes for Performance
-- =====================================================

CREATE INDEX IF NOT EXISTS "idx_user_security_settings_user" ON "public"."user_security_settings" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_user_security_settings_tenant" ON "public"."user_security_settings" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_resource_permissions_resource" ON "public"."resource_permissions" ("resource_id");
CREATE INDEX IF NOT EXISTS "idx_resource_permissions_tenant" ON "public"."resource_permissions" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_resource_usage_log_resource" ON "public"."resource_usage_log" ("resource_id");
CREATE INDEX IF NOT EXISTS "idx_resource_usage_log_user" ON "public"."resource_usage_log" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_resource_usage_log_created" ON "public"."resource_usage_log" ("created_at");

-- =====================================================
-- 5. Row Level Security
-- =====================================================

ALTER TABLE "public"."user_security_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."resource_permissions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."resource_usage_log" ENABLE ROW LEVEL SECURITY;

-- User security settings: Users can only see/edit their own
CREATE POLICY "user_security_settings_own_access" ON "public"."user_security_settings"
    USING (user_id = auth.uid());

CREATE POLICY "user_security_settings_tenant_isolation" ON "public"."user_security_settings"
    USING (tenant_id = public.current_tenant_id());

-- Resource permissions: Admin manage, all can view
CREATE POLICY "resource_permissions_tenant_isolation" ON "public"."resource_permissions"
    USING (tenant_id = public.current_tenant_id());

CREATE POLICY "resource_permissions_admin_manage" ON "public"."resource_permissions"
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = auth.uid() 
            AND role IN ('admin', 'platform_admin')
            AND tenant_id = resource_permissions.tenant_id
        )
    );

-- Resource usage log: Users can see own, staff can see all
CREATE POLICY "resource_usage_log_tenant_isolation" ON "public"."resource_usage_log"
    USING (tenant_id = public.current_tenant_id());

CREATE POLICY "resource_usage_log_own_access" ON "public"."resource_usage_log"
    FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "resource_usage_log_staff_access" ON "public"."resource_usage_log"
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = auth.uid() 
            AND role IN ('admin', 'platform_admin', 'teacher')
            AND tenant_id = resource_usage_log.tenant_id
        )
    );

-- =====================================================
-- 6. Grants
-- =====================================================

GRANT ALL ON TABLE "public"."user_security_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."user_security_settings" TO "service_role";
GRANT ALL ON TABLE "public"."resource_permissions" TO "authenticated";
GRANT ALL ON TABLE "public"."resource_permissions" TO "service_role";
GRANT ALL ON TABLE "public"."resource_usage_log" TO "authenticated";
GRANT ALL ON TABLE "public"."resource_usage_log" TO "service_role";

-- =====================================================
-- 7. AI Settings Table
-- For useAI.ts hook
-- =====================================================

CREATE TABLE IF NOT EXISTS "public"."ai_settings" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "provider" text NOT NULL DEFAULT 'openai' CHECK (provider IN ('openai', 'gemini', 'anthropic', 'local')),
    "api_key_encrypted" text,
    "model" text DEFAULT 'gpt-4',
    "max_tokens" integer DEFAULT 2048,
    "temperature" numeric(3,2) DEFAULT 0.7,
    "features_enabled" jsonb DEFAULT '{"homework_generation": true, "message_suggestions": true, "translations": true}'::jsonb,
    "monthly_limit" integer DEFAULT 1000,
    "current_usage" integer DEFAULT 0,
    "usage_reset_at" timestamptz,
    "is_active" boolean DEFAULT true,
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now(),
    CONSTRAINT "unique_ai_settings_tenant" UNIQUE ("tenant_id")
);

ALTER TABLE "public"."ai_settings" OWNER TO "postgres";

-- =====================================================
-- 8. Tenant Settings Table  
-- For useSessionManagement.ts hook
-- =====================================================

CREATE TABLE IF NOT EXISTS "public"."tenant_settings" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "session_settings" jsonb DEFAULT '{"timeout_minutes": 60, "max_concurrent_sessions": 5, "force_logout_on_password_change": true}'::jsonb,
    "security_settings" jsonb DEFAULT '{"password_min_length": 8, "require_2fa_admin": false, "ip_whitelist": []}'::jsonb,
    "notification_settings" jsonb DEFAULT '{"email_enabled": true, "sms_enabled": true, "push_enabled": true}'::jsonb,
    "branding_settings" jsonb DEFAULT '{}'::jsonb,
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now(),
    CONSTRAINT "unique_tenant_settings" UNIQUE ("tenant_id")
);

ALTER TABLE "public"."tenant_settings" OWNER TO "postgres";

-- =====================================================
-- 9. Additional Indexes
-- =====================================================

CREATE INDEX IF NOT EXISTS "idx_ai_settings_tenant" ON "public"."ai_settings" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_tenant_settings_tenant" ON "public"."tenant_settings" ("tenant_id");

-- =====================================================
-- 10. RLS for New Tables
-- =====================================================

ALTER TABLE "public"."ai_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."tenant_settings" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ai_settings_tenant_isolation" ON "public"."ai_settings"
    USING (tenant_id = public.current_tenant_id());

CREATE POLICY "ai_settings_admin_manage" ON "public"."ai_settings"
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = auth.uid() 
            AND role IN ('admin', 'platform_admin')
            AND tenant_id = ai_settings.tenant_id
        )
    );

CREATE POLICY "tenant_settings_tenant_isolation" ON "public"."tenant_settings"
    USING (tenant_id = public.current_tenant_id());

CREATE POLICY "tenant_settings_admin_manage" ON "public"."tenant_settings"
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = auth.uid() 
            AND role IN ('admin', 'platform_admin')
            AND tenant_id = tenant_settings.tenant_id
        )
    );

-- =====================================================
-- 11. Grants for New Tables
-- =====================================================

GRANT ALL ON TABLE "public"."ai_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."ai_settings" TO "service_role";
GRANT ALL ON TABLE "public"."tenant_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."tenant_settings" TO "service_role";

-- =====================================================
-- 12. Offline Pack Downloads Table
-- For useOfflinePacks.ts hook
-- =====================================================

CREATE TABLE IF NOT EXISTS "public"."offline_pack_downloads" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "pack_id" uuid NOT NULL REFERENCES "public"."offline_packs"("id") ON DELETE CASCADE,
    "user_id" uuid NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "device_info" jsonb,
    "downloaded_at" timestamptz DEFAULT now(),
    "sync_status" text DEFAULT 'pending' CHECK (sync_status IN ('pending', 'synced', 'error')),
    "last_synced_at" timestamptz,
    "created_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."offline_pack_downloads" OWNER TO "postgres";

CREATE INDEX IF NOT EXISTS "idx_offline_pack_downloads_pack" ON "public"."offline_pack_downloads" ("pack_id");
CREATE INDEX IF NOT EXISTS "idx_offline_pack_downloads_user" ON "public"."offline_pack_downloads" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_offline_pack_downloads_tenant" ON "public"."offline_pack_downloads" ("tenant_id");

ALTER TABLE "public"."offline_pack_downloads" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "offline_pack_downloads_tenant_isolation" ON "public"."offline_pack_downloads"
    USING (tenant_id = public.current_tenant_id());

CREATE POLICY "offline_pack_downloads_own_access" ON "public"."offline_pack_downloads"
    FOR ALL USING (user_id = auth.uid());

GRANT ALL ON TABLE "public"."offline_pack_downloads" TO "authenticated";
GRANT ALL ON TABLE "public"."offline_pack_downloads" TO "service_role";
