-- =====================================================
-- Migration: Final Missing Tables (Pass 11)
-- Created: 2025-12-09
-- Description: Creates 5 remaining tables referenced by frontend
-- Tables: role_context, sensitive_action_log, staff_assignments,
--         student_subject_enrollment, user_invitations_v2
-- =====================================================

-- =====================================================
-- Table: role_context
-- Purpose: Multi-role support with department/title context
-- Referenced in: src/lib/roleContext.ts
-- =====================================================
DROP TABLE IF EXISTS "public"."role_context" CASCADE;
CREATE TABLE IF NOT EXISTS "public"."role_context" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "role" TEXT NOT NULL,
    "department_id" UUID,
    "title" TEXT,
    "is_acting" BOOLEAN NOT NULL DEFAULT false,
    "effective_from" TIMESTAMPTZ NOT NULL DEFAULT now(),
    "effective_to" TIMESTAMPTZ,
    "reports_to" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT "role_context_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "role_context_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    CONSTRAINT "role_context_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "role_context_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE SET NULL,
    CONSTRAINT "role_context_reports_to_fkey" FOREIGN KEY ("reports_to") REFERENCES "public"."profiles"("id") ON DELETE SET NULL
);

ALTER TABLE "public"."role_context" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_isolation_role_context" ON "public"."role_context"
    FOR ALL USING (tenant_id = (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

CREATE INDEX IF NOT EXISTS idx_role_context_user_id ON "public"."role_context"(user_id);
CREATE INDEX IF NOT EXISTS idx_role_context_tenant_id ON "public"."role_context"(tenant_id);
CREATE INDEX IF NOT EXISTS idx_role_context_effective_from ON "public"."role_context"(effective_from);
CREATE INDEX IF NOT EXISTS idx_role_context_effective_dates ON "public"."role_context"(effective_from, effective_to);

-- =====================================================
-- Table: sensitive_action_log
-- Purpose: Audit trail for sensitive actions requiring re-auth
-- Referenced in: src/lib/auth/reauth.ts
-- =====================================================
DROP TABLE IF EXISTS "public"."sensitive_action_log" CASCADE;
CREATE TABLE IF NOT EXISTS "public"."sensitive_action_log" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "action_type" TEXT NOT NULL, -- 'view' or 'modify'
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT,
    "last_reauth_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    "reauth_method" TEXT NOT NULL DEFAULT 'password',
    "ip_address" INET,
    "user_agent" TEXT,
    "metadata" JSONB DEFAULT '{}'::jsonb,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT "sensitive_action_log_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "sensitive_action_log_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "sensitive_action_log_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE
);

ALTER TABLE "public"."sensitive_action_log" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_isolation_sensitive_action_log" ON "public"."sensitive_action_log"
    FOR ALL USING (tenant_id = (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

CREATE POLICY "service_role_access_sensitive_action_log" ON "public"."sensitive_action_log"
    FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE INDEX IF NOT EXISTS idx_sensitive_action_log_tenant_id ON "public"."sensitive_action_log"(tenant_id);
CREATE INDEX IF NOT EXISTS idx_sensitive_action_log_user_id ON "public"."sensitive_action_log"(user_id);
CREATE INDEX IF NOT EXISTS idx_sensitive_action_log_created_at ON "public"."sensitive_action_log"(created_at);
CREATE INDEX IF NOT EXISTS idx_sensitive_action_log_entity ON "public"."sensitive_action_log"(entity_type, entity_id);

-- =====================================================
-- Table: staff_assignments
-- Purpose: Class, subject, and homeroom teacher assignments
-- Referenced in: src/lib/staffAssignments.ts
-- =====================================================
DROP TABLE IF EXISTS "public"."staff_assignments" CASCADE;
CREATE TABLE IF NOT EXISTS "public"."staff_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "class_section_id" UUID,
    "is_homeroom_teacher" BOOLEAN NOT NULL DEFAULT false,
    "subject_code" TEXT,
    "effective_from" TIMESTAMPTZ NOT NULL DEFAULT now(),
    "effective_to" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT "staff_assignments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "staff_assignments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE,
    CONSTRAINT "staff_assignments_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "staff_assignments_class_section_id_fkey" FOREIGN KEY ("class_section_id") REFERENCES "public"."class_sections"("id") ON DELETE SET NULL
);

ALTER TABLE "public"."staff_assignments" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_isolation_staff_assignments" ON "public"."staff_assignments"
    FOR ALL USING (tenant_id = (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

CREATE INDEX IF NOT EXISTS idx_staff_assignments_user_id ON "public"."staff_assignments"(user_id);
CREATE INDEX IF NOT EXISTS idx_staff_assignments_tenant_id ON "public"."staff_assignments"(tenant_id);
CREATE INDEX IF NOT EXISTS idx_staff_assignments_class_section_id ON "public"."staff_assignments"(class_section_id);
CREATE INDEX IF NOT EXISTS idx_staff_assignments_effective_dates ON "public"."staff_assignments"(effective_from, effective_to);
CREATE INDEX IF NOT EXISTS idx_staff_assignments_homeroom ON "public"."staff_assignments"(class_section_id) WHERE is_homeroom_teacher = true;

-- =====================================================
-- Table: student_subject_enrollment
-- Purpose: Track student enrollment in subjects
-- Referenced in: src/lib/subjects.ts
-- =====================================================
DROP TABLE IF EXISTS "public"."student_subject_enrollment" CASCADE;
CREATE TABLE IF NOT EXISTS "public"."student_subject_enrollment" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "student_id" UUID NOT NULL,
    "subject_code" TEXT,
    "subject_catalog_id" UUID,
    "tenant_id" UUID NOT NULL,
    "optional_group_id" UUID,
    "enrolled_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    "withdrawn_at" TIMESTAMPTZ,
    "changed_by" UUID,
    "change_reason" TEXT,
    "locked" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT "student_subject_enrollment_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "student_subject_enrollment_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE,
    CONSTRAINT "student_subject_enrollment_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "student_subject_enrollment_subject_catalog_id_fkey" FOREIGN KEY ("subject_catalog_id") REFERENCES "public"."subject_catalog"("id") ON DELETE SET NULL,
    CONSTRAINT "student_subject_enrollment_optional_group_id_fkey" FOREIGN KEY ("optional_group_id") REFERENCES "public"."subject_option_groups"("id") ON DELETE SET NULL,
    CONSTRAINT "student_subject_enrollment_changed_by_fkey" FOREIGN KEY ("changed_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL
);

ALTER TABLE "public"."student_subject_enrollment" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_isolation_student_subject_enrollment" ON "public"."student_subject_enrollment"
    FOR ALL USING (tenant_id = (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

CREATE INDEX IF NOT EXISTS idx_student_subject_enrollment_student_id ON "public"."student_subject_enrollment"(student_id);
CREATE INDEX IF NOT EXISTS idx_student_subject_enrollment_tenant_id ON "public"."student_subject_enrollment"(tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_subject_enrollment_subject_code ON "public"."student_subject_enrollment"(subject_code);
CREATE INDEX IF NOT EXISTS idx_student_subject_enrollment_active ON "public"."student_subject_enrollment"(student_id) WHERE withdrawn_at IS NULL;

-- =====================================================
-- Table: user_invitations_v2
-- Purpose: Username-based invitations with temp passwords
-- Referenced in: src/lib/auth/invitations.ts, src/lib/import/rate-limiter.ts
-- =====================================================
DROP TABLE IF EXISTS "public"."user_invitations_v2" CASCADE;
CREATE TABLE IF NOT EXISTS "public"."user_invitations_v2" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "invited_by" UUID,
    "username" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT,
    "role" TEXT NOT NULL,
    "department_id" UUID,
    "class_id" UUID,
    "invitation_token" TEXT NOT NULL UNIQUE,
    "temp_password_hash" TEXT, -- Hashed temp password
    "status" TEXT NOT NULL DEFAULT 'pending', -- pending, accepted, cancelled, expired
    "expires_at" TIMESTAMPTZ NOT NULL,
    "accepted_at" TIMESTAMPTZ,
    "tenant_note" TEXT,
    "metadata" JSONB DEFAULT '{}'::jsonb,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT "user_invitations_v2_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "user_invitations_v2_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    CONSTRAINT "user_invitations_v2_invited_by_fkey" FOREIGN KEY ("invited_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
    CONSTRAINT "user_invitations_v2_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE SET NULL,
    CONSTRAINT "user_invitations_v2_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."class_sections"("id") ON DELETE SET NULL
);

ALTER TABLE "public"."user_invitations_v2" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_isolation_user_invitations_v2" ON "public"."user_invitations_v2"
    FOR ALL USING (tenant_id = (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

-- Allow anonymous users to read pending invitations by token (for accepting)
CREATE POLICY "anon_read_pending_invitations_v2" ON "public"."user_invitations_v2"
    FOR SELECT TO anon
    USING (status = 'pending' AND expires_at > now());

CREATE POLICY "service_role_access_user_invitations_v2" ON "public"."user_invitations_v2"
    FOR ALL TO service_role USING (true) WITH CHECK (true);

CREATE INDEX IF NOT EXISTS idx_user_invitations_v2_tenant_id ON "public"."user_invitations_v2"(tenant_id);
CREATE INDEX IF NOT EXISTS idx_user_invitations_v2_token ON "public"."user_invitations_v2"(invitation_token);
CREATE INDEX IF NOT EXISTS idx_user_invitations_v2_status ON "public"."user_invitations_v2"(status);
CREATE INDEX IF NOT EXISTS idx_user_invitations_v2_expires_at ON "public"."user_invitations_v2"(expires_at);
CREATE INDEX IF NOT EXISTS idx_user_invitations_v2_username ON "public"."user_invitations_v2"(tenant_id, username);

-- =====================================================
-- End of Migration
-- =====================================================
