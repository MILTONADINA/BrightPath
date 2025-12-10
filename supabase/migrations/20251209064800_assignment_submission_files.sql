-- Missing Tables Migration - Pass 8
-- Assignment and Submission Files tables

-- =====================================================
-- assignment_files table (useAssignments.ts)
-- =====================================================
DROP TABLE IF EXISTS "public"."assignment_files" CASCADE;
CREATE TABLE IF NOT EXISTS "public"."assignment_files" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "assignment_id" uuid NOT NULL REFERENCES "public"."assignments"("id") ON DELETE CASCADE,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "file_name" text NOT NULL,
    "file_type" text,
    "file_size" bigint,
    "storage_path" text NOT NULL,
    "file_url" text,
    "uploaded_by" uuid REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
    "created_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."assignment_files" OWNER TO "postgres";
CREATE INDEX IF NOT EXISTS "idx_assignment_files_assignment" ON "public"."assignment_files" ("assignment_id");
CREATE INDEX IF NOT EXISTS "idx_assignment_files_tenant" ON "public"."assignment_files" ("tenant_id");
ALTER TABLE "public"."assignment_files" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "assignment_files_tenant_isolation" ON "public"."assignment_files"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

GRANT ALL ON TABLE "public"."assignment_files" TO "authenticated";
GRANT ALL ON TABLE "public"."assignment_files" TO "service_role";

-- =====================================================
-- submission_files table (useAssignments.ts)
-- =====================================================
DROP TABLE IF EXISTS "public"."submission_files" CASCADE;
CREATE TABLE IF NOT EXISTS "public"."submission_files" (
    "id" uuid DEFAULT extensions.uuid_generate_v4() NOT NULL PRIMARY KEY,
    "submission_id" uuid NOT NULL REFERENCES "public"."assignment_submissions"("id") ON DELETE CASCADE,
    "tenant_id" uuid NOT NULL REFERENCES "public"."tenants"("id") ON DELETE CASCADE,
    "file_name" text NOT NULL,
    "file_type" text,
    "file_size" bigint,
    "storage_path" text NOT NULL,
    "file_url" text,
    "uploaded_by" uuid REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
    "created_at" timestamptz DEFAULT now()
);

ALTER TABLE "public"."submission_files" OWNER TO "postgres";
CREATE INDEX IF NOT EXISTS "idx_submission_files_submission" ON "public"."submission_files" ("submission_id");
CREATE INDEX IF NOT EXISTS "idx_submission_files_tenant" ON "public"."submission_files" ("tenant_id");
ALTER TABLE "public"."submission_files" ENABLE ROW LEVEL SECURITY;

-- Students can view/manage their own submissions
CREATE POLICY "submission_files_own" ON "public"."submission_files"
    FOR ALL USING (
        uploaded_by = auth.uid()
        OR tenant_id IN (
            SELECT tenant_id FROM public.user_roles WHERE user_id = auth.uid() AND role IN ('teacher', 'principal', 'admin')
        )
    );

GRANT ALL ON TABLE "public"."submission_files" TO "authenticated";
GRANT ALL ON TABLE "public"."submission_files" TO "service_role";
