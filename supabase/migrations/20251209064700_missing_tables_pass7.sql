-- Missing Tables Migration - Pass 7
-- Additional tables required by frontend but missing from database schema

-- =====================================================
-- expense_approvals table (PrincipalDashboard.tsx)
-- =====================================================
CREATE TABLE IF NOT EXISTS "public"."expense_approvals" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "expense_id" uuid,
    "amount" numeric NOT NULL,
    "description" text,
    "category" text,
    "requested_by" uuid REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
    "approved_by" uuid REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
    "status" text DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    "notes" text,
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."expense_approvals" OWNER TO "postgres";
CREATE INDEX IF NOT EXISTS "idx_expense_approvals_tenant" ON "public"."expense_approvals" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_expense_approvals_status" ON "public"."expense_approvals" ("status");
ALTER TABLE "public"."expense_approvals" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "expense_approvals_tenant_isolation" ON "public"."expense_approvals"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

GRANT ALL ON TABLE "public"."expense_approvals" TO "authenticated";
GRANT ALL ON TABLE "public"."expense_approvals" TO "service_role";

-- =====================================================
-- inventory_items table (InventoryManagement.tsx)
-- =====================================================
CREATE TABLE IF NOT EXISTS "public"."inventory_items" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "item_name" text NOT NULL,
    "item_code" text,
    "category" text,
    "quantity" integer DEFAULT 0,
    "unit" text,
    "unit_price" numeric DEFAULT 0,
    "reorder_level" integer DEFAULT 10,
    "location" text,
    "supplier" text,
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."inventory_items" OWNER TO "postgres";
CREATE INDEX IF NOT EXISTS "idx_inventory_items_tenant" ON "public"."inventory_items" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_inventory_items_category" ON "public"."inventory_items" ("category");
ALTER TABLE "public"."inventory_items" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "inventory_items_tenant_isolation" ON "public"."inventory_items"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

GRANT ALL ON TABLE "public"."inventory_items" TO "authenticated";
GRANT ALL ON TABLE "public"."inventory_items" TO "service_role";

-- =====================================================
-- mtn_settings table (useFeatureConfigurationPrompt.ts)
-- =====================================================
CREATE TABLE IF NOT EXISTS "public"."mtn_settings" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "subscription_key" text,
    "api_user_id" text,
    "api_key" text,
    "environment" text DEFAULT 'sandbox',
    "callback_url" text,
    "is_active" boolean DEFAULT false,
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now(),
    CONSTRAINT "unique_mtn_settings_tenant" UNIQUE ("tenant_id")
);

ALTER TABLE "public"."mtn_settings" OWNER TO "postgres";
CREATE INDEX IF NOT EXISTS "idx_mtn_settings_tenant" ON "public"."mtn_settings" ("tenant_id");
ALTER TABLE "public"."mtn_settings" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "mtn_settings_tenant_isolation" ON "public"."mtn_settings"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('admin', 'owner')));

GRANT ALL ON TABLE "public"."mtn_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."mtn_settings" TO "service_role";

-- =====================================================
-- policy_templates table (OwnerPolicies.tsx)
-- =====================================================
CREATE TABLE IF NOT EXISTS "public"."policy_templates" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "organization_id" uuid REFERENCES "public"."organizations"("id") ON DELETE CASCADE,
    "template_type" text,
    "name" text,
    "description" text,
    "template_data" jsonb DEFAULT '{}',
    "policy_type" text,
    "policy_key" text,
    "policy_value" jsonb,
    "is_active" boolean DEFAULT true,
    "created_by" uuid REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."policy_templates" OWNER TO "postgres";
CREATE INDEX IF NOT EXISTS "idx_policy_templates_org" ON "public"."policy_templates" ("organization_id");
ALTER TABLE "public"."policy_templates" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "policy_templates_org_access" ON "public"."policy_templates"
    FOR ALL USING (
        organization_id IN (
            SELECT organization_id FROM public.org_users WHERE user_id = auth.uid()
        )
    );

GRANT ALL ON TABLE "public"."policy_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."policy_templates" TO "service_role";

-- =====================================================
-- policy_template_distributions table (OwnerPolicies.tsx)
-- =====================================================
CREATE TABLE IF NOT EXISTS "public"."policy_template_distributions" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "template_id" uuid NOT NULL REFERENCES "public"."policy_templates"("id") ON DELETE CASCADE,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "distributed_by" uuid REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
    "applied" boolean DEFAULT false,
    "applied_at" timestamptz,
    "created_at" timestamptz DEFAULT now(),
    CONSTRAINT "unique_template_distribution" UNIQUE ("template_id", "tenant_id")
);

ALTER TABLE "public"."policy_template_distributions" OWNER TO "postgres";
CREATE INDEX IF NOT EXISTS "idx_policy_template_dist_template" ON "public"."policy_template_distributions" ("template_id");
CREATE INDEX IF NOT EXISTS "idx_policy_template_dist_tenant" ON "public"."policy_template_distributions" ("tenant_id");
ALTER TABLE "public"."policy_template_distributions" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "policy_template_distributions_access" ON "public"."policy_template_distributions"
    FOR ALL USING (
        tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid())
        OR 
        template_id IN (
            SELECT id FROM public.policy_templates pt
            WHERE pt.organization_id IN (
                SELECT organization_id FROM public.org_users WHERE user_id = auth.uid()
            )
        )
    );

GRANT ALL ON TABLE "public"."policy_template_distributions" TO "authenticated";
GRANT ALL ON TABLE "public"."policy_template_distributions" TO "service_role";

-- =====================================================
-- schedule_slots table (AdvancedScheduling.tsx)
-- =====================================================
CREATE TABLE IF NOT EXISTS "public"."schedule_slots" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "class_section_id" uuid REFERENCES "public"."class_sections"("id") ON DELETE CASCADE,
    "course_id" uuid REFERENCES "public"."courses"("id") ON DELETE SET NULL,
    "teacher_id" uuid REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
    "day_of_week" integer NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 6),
    "start_time" time NOT NULL,
    "end_time" time NOT NULL,
    "room" text,
    "is_recurring" boolean DEFAULT true,
    "effective_from" date,
    "effective_until" date,
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."schedule_slots" OWNER TO "postgres";
CREATE INDEX IF NOT EXISTS "idx_schedule_slots_tenant" ON "public"."schedule_slots" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_schedule_slots_class" ON "public"."schedule_slots" ("class_section_id");
CREATE INDEX IF NOT EXISTS "idx_schedule_slots_teacher" ON "public"."schedule_slots" ("teacher_id");
ALTER TABLE "public"."schedule_slots" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "schedule_slots_tenant_isolation" ON "public"."schedule_slots"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

GRANT ALL ON TABLE "public"."schedule_slots" TO "authenticated";
GRANT ALL ON TABLE "public"."schedule_slots" TO "service_role";

-- =====================================================
-- Note: student_course_enrollments and student_gpa_records 
-- already exist in 20251209063600_course_credits_gpa.sql
-- =====================================================
