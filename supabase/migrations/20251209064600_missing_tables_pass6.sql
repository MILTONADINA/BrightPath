-- Missing Tables Migration - Pass 6
-- Tables required by frontend but missing from database schema

-- =====================================================
-- materials table (NetworkAnalytics.tsx)
-- =====================================================
CREATE TABLE IF NOT EXISTS "public"."materials" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "school_id" uuid REFERENCES "public"."schools"("id") ON DELETE CASCADE,
    "title" text NOT NULL,
    "description" text,
    "file_path" text,
    "file_type" text,
    "file_size" bigint,
    "is_shared" boolean DEFAULT false,
    "shared_with" uuid[] DEFAULT '{}',
    "created_by" uuid REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."materials" OWNER TO "postgres";
CREATE INDEX IF NOT EXISTS "idx_materials_tenant" ON "public"."materials" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_materials_school" ON "public"."materials" ("school_id");
CREATE INDEX IF NOT EXISTS "idx_materials_shared" ON "public"."materials" ("is_shared");
ALTER TABLE "public"."materials" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "materials_tenant_isolation" ON "public"."materials"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

GRANT ALL ON TABLE "public"."materials" TO "authenticated";
GRANT ALL ON TABLE "public"."materials" TO "service_role";

-- =====================================================
-- parent_student_relationships table (useNotifications.ts)
-- =====================================================
CREATE TABLE IF NOT EXISTS "public"."parent_student_relationships" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "parent_id" uuid NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "student_id" uuid NOT NULL REFERENCES "public"."students"("id") ON DELETE CASCADE,
    "relationship_type" text DEFAULT 'guardian',
    "is_primary" boolean DEFAULT false,
    "status" text DEFAULT 'active',
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now(),
    CONSTRAINT "unique_parent_student" UNIQUE ("parent_id", "student_id")
);

ALTER TABLE "public"."parent_student_relationships" OWNER TO "postgres";
CREATE INDEX IF NOT EXISTS "idx_parent_student_rel_tenant" ON "public"."parent_student_relationships" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_parent_student_rel_parent" ON "public"."parent_student_relationships" ("parent_id");
CREATE INDEX IF NOT EXISTS "idx_parent_student_rel_student" ON "public"."parent_student_relationships" ("student_id");
ALTER TABLE "public"."parent_student_relationships" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "parent_student_relationships_tenant_isolation" ON "public"."parent_student_relationships"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

GRANT ALL ON TABLE "public"."parent_student_relationships" TO "authenticated";
GRANT ALL ON TABLE "public"."parent_student_relationships" TO "service_role";

-- =====================================================
-- pwa_installations table (usePWAInstall.ts)
-- =====================================================
CREATE TABLE IF NOT EXISTS "public"."pwa_installations" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "user_id" uuid REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "device_info" jsonb,
    "install_source" text DEFAULT 'browser',
    "created_at" timestamptz DEFAULT now(),
    CONSTRAINT "unique_user_pwa" UNIQUE ("user_id")
);

ALTER TABLE "public"."pwa_installations" OWNER TO "postgres";
CREATE INDEX IF NOT EXISTS "idx_pwa_installations_tenant" ON "public"."pwa_installations" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_pwa_installations_user" ON "public"."pwa_installations" ("user_id");
ALTER TABLE "public"."pwa_installations" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "pwa_installations_own" ON "public"."pwa_installations"
    FOR ALL USING (user_id = auth.uid() OR tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

GRANT ALL ON TABLE "public"."pwa_installations" TO "authenticated";
GRANT ALL ON TABLE "public"."pwa_installations" TO "service_role";

-- =====================================================
-- role_assignment_audit table (PrincipalTransferRequests.tsx)
-- =====================================================
CREATE TABLE IF NOT EXISTS "public"."role_assignment_audit" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "user_id" uuid NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "action" text NOT NULL,
    "old_role" text,
    "new_role" text,
    "performed_by" uuid REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
    "reason" text,
    "metadata" jsonb,
    "created_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."role_assignment_audit" OWNER TO "postgres";
CREATE INDEX IF NOT EXISTS "idx_role_audit_tenant" ON "public"."role_assignment_audit" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_role_audit_user" ON "public"."role_assignment_audit" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_role_audit_created" ON "public"."role_assignment_audit" ("created_at");
ALTER TABLE "public"."role_assignment_audit" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "role_assignment_audit_admin_view" ON "public"."role_assignment_audit"
    FOR SELECT USING (
        tenant_id IN (SELECT tenant_id FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('admin', 'owner', 'principal', 'platform_admin'))
    );

CREATE POLICY "role_assignment_audit_service_insert" ON "public"."role_assignment_audit"
    FOR INSERT TO service_role WITH CHECK (true);

GRANT SELECT ON TABLE "public"."role_assignment_audit" TO "authenticated";
GRANT ALL ON TABLE "public"."role_assignment_audit" TO "service_role";

-- =====================================================
-- subject_catalog table (SubjectCatalog.tsx)
-- =====================================================
CREATE TABLE IF NOT EXISTS "public"."subject_catalog" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "subject_code" text NOT NULL,
    "name" text NOT NULL,
    "department_id" uuid REFERENCES "public"."departments"("id") ON DELETE SET NULL,
    "is_core" boolean DEFAULT false,
    "optional_group_id" uuid,
    "applicable_levels" text[] DEFAULT '{}',
    "weighting" numeric DEFAULT 1,
    "credits" integer,
    "description" text,
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now(),
    CONSTRAINT "unique_subject_code_tenant" UNIQUE ("tenant_id", "subject_code")
);

ALTER TABLE "public"."subject_catalog" OWNER TO "postgres";
CREATE INDEX IF NOT EXISTS "idx_subject_catalog_tenant" ON "public"."subject_catalog" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_subject_catalog_code" ON "public"."subject_catalog" ("subject_code");
ALTER TABLE "public"."subject_catalog" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "subject_catalog_tenant_isolation" ON "public"."subject_catalog"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

GRANT ALL ON TABLE "public"."subject_catalog" TO "authenticated";
GRANT ALL ON TABLE "public"."subject_catalog" TO "service_role";

-- =====================================================
-- subject_option_groups table (SubjectCatalog.tsx)
-- =====================================================
CREATE TABLE IF NOT EXISTS "public"."subject_option_groups" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "name" text NOT NULL,
    "description" text,
    "min_selections" integer DEFAULT 1,
    "max_selections" integer DEFAULT 3,
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."subject_option_groups" OWNER TO "postgres";
CREATE INDEX IF NOT EXISTS "idx_subject_option_groups_tenant" ON "public"."subject_option_groups" ("tenant_id");
ALTER TABLE "public"."subject_option_groups" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "subject_option_groups_tenant_isolation" ON "public"."subject_option_groups"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

GRANT ALL ON TABLE "public"."subject_option_groups" TO "authenticated";
GRANT ALL ON TABLE "public"."subject_option_groups" TO "service_role";

-- Add foreign key from subject_catalog to subject_option_groups
ALTER TABLE "public"."subject_catalog" 
    ADD CONSTRAINT "fk_subject_catalog_option_group" 
    FOREIGN KEY ("optional_group_id") 
    REFERENCES "public"."subject_option_groups"("id") ON DELETE SET NULL;

-- =====================================================
-- tenants_registry table (TenantResolver.ts)
-- =====================================================
CREATE TABLE IF NOT EXISTS "public"."tenants_registry" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "subdomain" text UNIQUE,
    "custom_domain" text UNIQUE,
    "is_active" boolean DEFAULT true,
    "dns_verified" boolean DEFAULT false,
    "ssl_provisioned" boolean DEFAULT false,
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."tenants_registry" OWNER TO "postgres";
CREATE INDEX IF NOT EXISTS "idx_tenants_registry_subdomain" ON "public"."tenants_registry" ("subdomain");
CREATE INDEX IF NOT EXISTS "idx_tenants_registry_domain" ON "public"."tenants_registry" ("custom_domain");
ALTER TABLE "public"."tenants_registry" ENABLE ROW LEVEL SECURITY;

-- Allow public access for domain resolution
CREATE POLICY "tenants_registry_public_read" ON "public"."tenants_registry"
    FOR SELECT TO anon USING (is_active = true);

CREATE POLICY "tenants_registry_admin_manage" ON "public"."tenants_registry"
    FOR ALL USING (
        tenant_id IN (SELECT tenant_id FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('admin', 'owner', 'platform_admin'))
    );

GRANT SELECT ON TABLE "public"."tenants_registry" TO "anon";
GRANT ALL ON TABLE "public"."tenants_registry" TO "authenticated";
GRANT ALL ON TABLE "public"."tenants_registry" TO "service_role";

-- =====================================================
-- user_2fa table (TwoFactorSetup.tsx)
-- =====================================================
CREATE TABLE IF NOT EXISTS "public"."user_2fa" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "user_id" uuid NOT NULL REFERENCES auth.users("id") ON DELETE CASCADE,
    "enabled" boolean DEFAULT false,
    "secret" text,
    "backup_codes" text[],
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now(),
    CONSTRAINT "unique_user_2fa" UNIQUE ("user_id")
);

ALTER TABLE "public"."user_2fa" OWNER TO "postgres";
CREATE INDEX IF NOT EXISTS "idx_user_2fa_user" ON "public"."user_2fa" ("user_id");
ALTER TABLE "public"."user_2fa" ENABLE ROW LEVEL SECURITY;

-- Users can only manage their own 2FA
CREATE POLICY "user_2fa_own" ON "public"."user_2fa"
    FOR ALL USING (user_id = auth.uid());

GRANT ALL ON TABLE "public"."user_2fa" TO "authenticated";
GRANT ALL ON TABLE "public"."user_2fa" TO "service_role";
