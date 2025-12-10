-- Missing Tables Migration - Pass 9
-- Additional tables found in deep scan

-- =====================================================
-- leave_requests table (PrincipalDashboard.tsx)
-- =====================================================
CREATE TABLE IF NOT EXISTS "public"."leave_requests" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "user_id" uuid NOT NULL REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    "leave_type" text NOT NULL DEFAULT 'annual',
    "start_date" date NOT NULL,
    "end_date" date NOT NULL,
    "reason" text,
    "status" text DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
    "approved_by" uuid REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
    "approved_at" timestamptz,
    "notes" text,
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."leave_requests" OWNER TO "postgres";
CREATE INDEX IF NOT EXISTS "idx_leave_requests_tenant" ON "public"."leave_requests" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_leave_requests_user" ON "public"."leave_requests" ("user_id");
CREATE INDEX IF NOT EXISTS "idx_leave_requests_status" ON "public"."leave_requests" ("status");
ALTER TABLE "public"."leave_requests" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "leave_requests_tenant_isolation" ON "public"."leave_requests"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

GRANT ALL ON TABLE "public"."leave_requests" TO "authenticated";
GRANT ALL ON TABLE "public"."leave_requests" TO "service_role";

-- =====================================================
-- payment_gateway_settings table (PrincipalDashboard.tsx)
-- =====================================================
CREATE TABLE IF NOT EXISTS "public"."payment_gateway_settings" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "gateway_type" text NOT NULL,
    "is_active" boolean DEFAULT false,
    "is_primary" boolean DEFAULT false,
    "settings" jsonb DEFAULT '{}',
    "test_mode" boolean DEFAULT true,
    "webhook_url" text,
    "webhook_secret" text,
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now(),
    CONSTRAINT "unique_gateway_tenant" UNIQUE ("tenant_id", "gateway_type")
);

ALTER TABLE "public"."payment_gateway_settings" OWNER TO "postgres";
CREATE INDEX IF NOT EXISTS "idx_payment_gateway_settings_tenant" ON "public"."payment_gateway_settings" ("tenant_id");
ALTER TABLE "public"."payment_gateway_settings" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "payment_gateway_settings_tenant" ON "public"."payment_gateway_settings"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('admin', 'owner')));

GRANT ALL ON TABLE "public"."payment_gateway_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."payment_gateway_settings" TO "service_role";

-- =====================================================
-- payment_plans table (usePaymentPlans.ts)
-- =====================================================
CREATE TABLE IF NOT EXISTS "public"."payment_plans" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "student_id" uuid NOT NULL REFERENCES "public"."students"("id") ON DELETE CASCADE,
    "invoice_id" uuid REFERENCES "public"."invoices"("id") ON DELETE SET NULL,
    "total_amount" numeric NOT NULL,
    "installment_amount" numeric NOT NULL,
    "frequency" text DEFAULT 'monthly' CHECK (frequency IN ('weekly', 'biweekly', 'monthly')),
    "start_date" date NOT NULL,
    "num_installments" integer NOT NULL,
    "installments_paid" integer DEFAULT 0,
    "status" text DEFAULT 'active' CHECK (status IN ('active', 'completed', 'defaulted', 'cancelled')),
    "notes" text,
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."payment_plans" OWNER TO "postgres";
CREATE INDEX IF NOT EXISTS "idx_payment_plans_tenant" ON "public"."payment_plans" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_payment_plans_student" ON "public"."payment_plans" ("student_id");
CREATE INDEX IF NOT EXISTS "idx_payment_plans_status" ON "public"."payment_plans" ("status");
ALTER TABLE "public"."payment_plans" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "payment_plans_tenant_isolation" ON "public"."payment_plans"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

GRANT ALL ON TABLE "public"."payment_plans" TO "authenticated";
GRANT ALL ON TABLE "public"."payment_plans" TO "service_role";

-- =====================================================
-- platform_settings table (GlobalAnnouncements.tsx, MaintenanceMode.tsx)
-- =====================================================
CREATE TABLE IF NOT EXISTS "public"."platform_settings" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "setting_key" text NOT NULL UNIQUE,
    "setting_value" jsonb,
    "description" text,
    "is_public" boolean DEFAULT false,
    "updated_by" uuid REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."platform_settings" OWNER TO "postgres";
CREATE INDEX IF NOT EXISTS "idx_platform_settings_key" ON "public"."platform_settings" ("setting_key");
ALTER TABLE "public"."platform_settings" ENABLE ROW LEVEL SECURITY;

-- Public settings can be read by anyone, other settings only by platform admins
CREATE POLICY "platform_settings_public_read" ON "public"."platform_settings"
    FOR SELECT USING (is_public = true);

CREATE POLICY "platform_settings_admin_manage" ON "public"."platform_settings"
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = auth.uid() 
            AND role IN ('platform_admin')
        )
    );

GRANT SELECT ON TABLE "public"."platform_settings" TO "anon";
GRANT ALL ON TABLE "public"."platform_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."platform_settings" TO "service_role";
