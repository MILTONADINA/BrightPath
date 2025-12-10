-- Phase 2.4 Communication Enhancements Migration
-- Adds: Fee Reminders, WhatsApp Delivery Tracking, Message Templates

-- =====================================================
-- 1. Message Templates Table (Moved up for dependency)
-- =====================================================

CREATE TABLE IF NOT EXISTS "public"."message_templates" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "name" text NOT NULL,
    "category" text NOT NULL CHECK (category IN ('fee_reminder', 'attendance', 'grade_release', 'general', 'emergency')),
    "subject" text, -- For email
    "body" text NOT NULL,
    "body_html" text, -- HTML version for email
    "variables" text[] DEFAULT ARRAY[]::text[], -- Available variables like {{student_name}}, {{amount_due}}
    "channel" text[] DEFAULT ARRAY['email']::text[],
    "language" text DEFAULT 'en',
    "is_default" boolean DEFAULT false,
    "is_active" boolean DEFAULT true,
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now(),
    CONSTRAINT "unique_tenant_template_name" UNIQUE ("tenant_id", "name", "language")
);

ALTER TABLE "public"."message_templates" OWNER TO "postgres";

-- =====================================================
-- 2. Fee Reminder Configuration Table
-- =====================================================

CREATE TABLE IF NOT EXISTS "public"."fee_reminder_rules" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "name" text NOT NULL,
    "description" text,
    "trigger_type" text NOT NULL CHECK (trigger_type IN ('days_before_due', 'days_after_due', 'on_due_date')),
    "trigger_days" integer NOT NULL DEFAULT 0, -- Days before/after due date
    "channel" text[] NOT NULL DEFAULT ARRAY['email']::text[], -- ['email', 'sms', 'whatsapp']
    "template_id" uuid REFERENCES "public"."message_templates"("id"),
    "min_amount_due" numeric(12,2) DEFAULT 0, -- Only send if balance >= this amount
    "fee_category_ids" uuid[] DEFAULT NULL, -- NULL means all categories
    "is_active" boolean DEFAULT true,
    "last_run_at" timestamptz,
    "created_at" timestamptz DEFAULT now(),
    "updated_at" timestamptz DEFAULT now(),
    CONSTRAINT "unique_tenant_rule_name" UNIQUE ("tenant_id", "name")
);

ALTER TABLE "public"."fee_reminder_rules" OWNER TO "postgres";

-- =====================================================
-- 3. Fee Reminder Log Table (tracks sent reminders)
-- =====================================================

CREATE TABLE IF NOT EXISTS "public"."fee_reminder_logs" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "rule_id" uuid NOT NULL REFERENCES "public"."fee_reminder_rules"("id") ON DELETE CASCADE,
    "invoice_id" uuid REFERENCES "public"."invoices"("id") ON DELETE SET NULL,
    "student_id" uuid REFERENCES "public"."students"("id") ON DELETE SET NULL,
    "recipient_user_id" uuid REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
    "channel" text NOT NULL, -- 'email', 'sms', 'whatsapp'
    "recipient_contact" text, -- email address or phone number
    "message_content" text,
    "status" text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'delivered', 'failed', 'read')),
    "external_message_id" text, -- WhatsApp/SMS provider message ID for tracking
    "error_message" text,
    "sent_at" timestamptz,
    "delivered_at" timestamptz,
    "read_at" timestamptz,
    "created_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."fee_reminder_logs" OWNER TO "postgres";

-- Add delivery tracking columns to notifications if not exists
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'notifications' AND column_name = 'channel') THEN
        ALTER TABLE "public"."notifications" 
            ADD COLUMN "channel" text DEFAULT 'in_app',
            ADD COLUMN "external_message_id" text,
            ADD COLUMN "delivery_status" text DEFAULT 'pending' CHECK (delivery_status IN ('pending', 'sent', 'delivered', 'read', 'failed')),
            ADD COLUMN "delivered_at" timestamptz,
            ADD COLUMN "failed_reason" text,
            ADD COLUMN "recipient_contact" text;
    END IF;
END $$;

-- =====================================================
-- 5. Indexes for Performance
-- =====================================================

CREATE INDEX IF NOT EXISTS "idx_fee_reminder_rules_tenant" ON "public"."fee_reminder_rules" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_fee_reminder_rules_active" ON "public"."fee_reminder_rules" ("is_active") WHERE "is_active" = true;
CREATE INDEX IF NOT EXISTS "idx_fee_reminder_logs_tenant" ON "public"."fee_reminder_logs" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_fee_reminder_logs_rule" ON "public"."fee_reminder_logs" ("rule_id");
CREATE INDEX IF NOT EXISTS "idx_fee_reminder_logs_status" ON "public"."fee_reminder_logs" ("status");
CREATE INDEX IF NOT EXISTS "idx_fee_reminder_logs_created" ON "public"."fee_reminder_logs" ("created_at");
CREATE INDEX IF NOT EXISTS "idx_message_templates_tenant" ON "public"."message_templates" ("tenant_id");
CREATE INDEX IF NOT EXISTS "idx_message_templates_category" ON "public"."message_templates" ("category");
CREATE INDEX IF NOT EXISTS "idx_notifications_delivery_status" ON "public"."notifications" ("delivery_status") WHERE "delivery_status" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "idx_notifications_external_id" ON "public"."notifications" ("external_message_id") WHERE "external_message_id" IS NOT NULL;

-- =====================================================
-- 6. Row Level Security Policies
-- =====================================================

ALTER TABLE "public"."fee_reminder_rules" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."fee_reminder_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."message_templates" ENABLE ROW LEVEL SECURITY;

-- Fee Reminder Rules: Admin/Finance access only
CREATE POLICY "fee_reminder_rules_tenant_isolation" ON "public"."fee_reminder_rules"
    USING (tenant_id = public.current_tenant_id());

CREATE POLICY "fee_reminder_rules_admin_insert" ON "public"."fee_reminder_rules"
    FOR INSERT WITH CHECK (
        tenant_id = public.current_tenant_id() AND
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = auth.uid() 
            AND role IN ('admin', 'platform_admin', 'finance')
            AND tenant_id = fee_reminder_rules.tenant_id
        )
    );

CREATE POLICY "fee_reminder_rules_admin_update" ON "public"."fee_reminder_rules"
    FOR UPDATE USING (
        tenant_id = public.current_tenant_id() AND
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = auth.uid() 
            AND role IN ('admin', 'platform_admin', 'finance')
            AND tenant_id = fee_reminder_rules.tenant_id
        )
    );

CREATE POLICY "fee_reminder_rules_admin_delete" ON "public"."fee_reminder_rules"
    FOR DELETE USING (
        tenant_id = public.current_tenant_id() AND
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = auth.uid() 
            AND role IN ('admin', 'platform_admin')
            AND tenant_id = fee_reminder_rules.tenant_id
        )
    );

-- Fee Reminder Logs: Admin/Finance read, service_role write
CREATE POLICY "fee_reminder_logs_tenant_isolation" ON "public"."fee_reminder_logs"
    USING (tenant_id = public.current_tenant_id());

CREATE POLICY "fee_reminder_logs_service_insert" ON "public"."fee_reminder_logs"
    FOR INSERT TO service_role WITH CHECK (true);

CREATE POLICY "fee_reminder_logs_service_update" ON "public"."fee_reminder_logs"
    FOR UPDATE TO service_role USING (true);

-- Message Templates: Admin manage, all staff read
CREATE POLICY "message_templates_tenant_isolation" ON "public"."message_templates"
    USING (tenant_id = public.current_tenant_id());

CREATE POLICY "message_templates_admin_insert" ON "public"."message_templates"
    FOR INSERT WITH CHECK (
        tenant_id = public.current_tenant_id() AND
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = auth.uid() 
            AND role IN ('admin', 'platform_admin')
            AND tenant_id = message_templates.tenant_id
        )
    );

CREATE POLICY "message_templates_admin_update" ON "public"."message_templates"
    FOR UPDATE USING (
        tenant_id = public.current_tenant_id() AND
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = auth.uid() 
            AND role IN ('admin', 'platform_admin')
            AND tenant_id = message_templates.tenant_id
        )
    );

-- =====================================================
-- 7. Default Fee Reminder Templates
-- =====================================================

-- Insert default templates (for new tenants via trigger or manual setup)
-- These are examples; actual insertion handled by app or onboarding

-- =====================================================
-- 8. Function to Process Fee Reminders (for scheduled job)
-- =====================================================

CREATE OR REPLACE FUNCTION public.process_fee_reminders()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_rule RECORD;
    v_invoice RECORD;
    v_reminder_count integer := 0;
    v_result jsonb := '{"processed": 0, "sent": 0, "errors": []}'::jsonb;
BEGIN
    -- Loop through active reminder rules
    FOR v_rule IN 
        SELECT r.*, t.name as tenant_name
        FROM public.fee_reminder_rules r
        JOIN public.tenants t ON t.id = r.tenant_id
        WHERE r.is_active = true
        AND (r.last_run_at IS NULL OR r.last_run_at < now() - interval '1 day')
    LOOP
        -- Find invoices matching this rule's criteria
        FOR v_invoice IN
            SELECT 
                i.*,
                s.id as student_id,
                s.first_name || ' ' || s.last_name as student_name,
                p.id as parent_id,
                p.email as parent_email,
                p.phone as parent_phone
            FROM public.invoices i
            JOIN public.students s ON s.id = i.student_id
            LEFT JOIN public.profiles p ON p.id = s.parent_id
            WHERE i.tenant_id = v_rule.tenant_id
            AND i.status IN ('pending', 'partial', 'overdue')
            AND (i.total_amount - COALESCE(i.paid_amount, 0)) >= v_rule.min_amount_due
            AND (
                (v_rule.trigger_type = 'days_before_due' AND i.due_date = CURRENT_DATE + v_rule.trigger_days)
                OR (v_rule.trigger_type = 'days_after_due' AND i.due_date = CURRENT_DATE - v_rule.trigger_days)
                OR (v_rule.trigger_type = 'on_due_date' AND i.due_date = CURRENT_DATE)
            )
            -- Don't send duplicate reminders for same rule/invoice/day
            AND NOT EXISTS (
                SELECT 1 FROM public.fee_reminder_logs l
                WHERE l.rule_id = v_rule.id
                AND l.invoice_id = i.id
                AND l.created_at::date = CURRENT_DATE
            )
        LOOP
            -- Create reminder log entry (actual sending handled by Edge Function webhook)
            INSERT INTO public.fee_reminder_logs (
                tenant_id, rule_id, invoice_id, student_id, 
                recipient_user_id, channel, recipient_contact, status
            )
            SELECT
                v_rule.tenant_id,
                v_rule.id,
                v_invoice.id,
                v_invoice.student_id,
                v_invoice.parent_id,
                unnest(v_rule.channel),
                CASE 
                    WHEN unnest(v_rule.channel) = 'email' THEN v_invoice.parent_email
                    ELSE v_invoice.parent_phone
                END,
                'pending';
            
            v_reminder_count := v_reminder_count + 1;
        END LOOP;
        
        -- Update last_run_at for the rule
        UPDATE public.fee_reminder_rules 
        SET last_run_at = now() 
        WHERE id = v_rule.id;
    END LOOP;
    
    v_result := jsonb_build_object(
        'processed', v_reminder_count,
        'timestamp', now()
    );
    
    RETURN v_result;
END;
$$;

-- =====================================================
-- 9. Function to Update WhatsApp Delivery Status
-- =====================================================

CREATE OR REPLACE FUNCTION public.update_whatsapp_delivery_status(
    p_external_message_id text,
    p_status text,
    p_error_message text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    -- Update notifications table
    UPDATE public.notifications
    SET 
        delivery_status = p_status,
        delivered_at = CASE WHEN p_status IN ('delivered', 'read') THEN now() ELSE delivered_at END,
        read_at = CASE WHEN p_status = 'read' THEN now() ELSE read_at END,
        failed_reason = p_error_message
    WHERE external_message_id = p_external_message_id;
    
    -- Update fee reminder logs
    UPDATE public.fee_reminder_logs
    SET 
        status = p_status,
        delivered_at = CASE WHEN p_status IN ('delivered', 'read') THEN now() ELSE delivered_at END,
        read_at = CASE WHEN p_status = 'read' THEN now() ELSE read_at END,
        error_message = p_error_message
    WHERE external_message_id = p_external_message_id;
    
    RETURN FOUND;
END;
$$;

-- =====================================================
-- 10. Grants
-- =====================================================

GRANT ALL ON TABLE "public"."fee_reminder_rules" TO "authenticated";
GRANT ALL ON TABLE "public"."fee_reminder_rules" TO "service_role";
GRANT ALL ON TABLE "public"."fee_reminder_logs" TO "authenticated";
GRANT ALL ON TABLE "public"."fee_reminder_logs" TO "service_role";
GRANT ALL ON TABLE "public"."message_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."message_templates" TO "service_role";
GRANT EXECUTE ON FUNCTION public.process_fee_reminders() TO "service_role";
GRANT EXECUTE ON FUNCTION public.update_whatsapp_delivery_status(text, text, text) TO "service_role";
