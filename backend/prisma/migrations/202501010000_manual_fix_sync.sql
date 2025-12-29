-- Manual Migration for Missing Tables
-- Generated 2025-01-01

CREATE TABLE IF NOT EXISTS "public"."broadcast_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "broadcast_type" TEXT NOT NULL,
    "template_id" UUID,
    "subject" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "channels" JSONB,
    "recipient_count" INTEGER NOT NULL,
    "sent_count" INTEGER NOT NULL DEFAULT 0,
    "delivered_count" INTEGER NOT NULL DEFAULT 0,
    "failed_count" INTEGER NOT NULL DEFAULT 0,
    "initiated_by" UUID NOT NULL,
    "approved_by" UUID,
    "sent_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "broadcast_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "broadcast_logs_tenant_id_idx" ON "public"."broadcast_logs"("tenant_id");

-- LMS Tables

CREATE TABLE IF NOT EXISTS "public"."course_materials" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL DEFAULT current_setting('app.current_tenant'::text)::uuid,
    "organization_id" UUID,
    "course_id" UUID,
    "subject_id" UUID,
    "class_id" UUID,
    "material_type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "file_url" TEXT,
    "external_url" TEXT,
    "file_size_bytes" INTEGER,
    "duration_seconds" INTEGER,
    "uploaded_by" UUID NOT NULL,
    "visibility" TEXT NOT NULL DEFAULT 'students_only',
    "display_order" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "course_materials_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "course_materials_tenant_id_idx" ON "public"."course_materials"("tenant_id");

-- Document Tables

CREATE TABLE IF NOT EXISTS "public"."documents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL DEFAULT current_setting('app.current_tenant'::text)::uuid,
    "organization_id" UUID,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "document_type" TEXT NOT NULL,
    "file_url" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "file_size_bytes" INTEGER NOT NULL,
    "mime_type" TEXT NOT NULL,
    "uploaded_by" UUID NOT NULL,
    "folder" TEXT,
    "tags" TEXT[],
    "is_public" BOOLEAN NOT NULL DEFAULT false,
    "access_level" TEXT NOT NULL DEFAULT 'owner_only',
    "related_entity_type" TEXT,
    "related_entity_id" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "parent_document_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "documents_tenant_id_idx" ON "public"."documents"("tenant_id");

CREATE TABLE IF NOT EXISTS "public"."document_access_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "document_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "ip_address" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "document_access_logs_pkey" PRIMARY KEY ("id")
);


CREATE INDEX IF NOT EXISTS "document_access_logs_document_id_idx" ON "public"."document_access_logs"("document_id");

-- Assessment Tables

CREATE TABLE IF NOT EXISTS "public"."assessments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL DEFAULT current_setting('app.current_tenant'::text)::uuid,
    "subject_id" UUID NOT NULL,
    "class_id" UUID NOT NULL,
    "term_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "max_marks" DOUBLE PRECISION NOT NULL DEFAULT 100,
    "weight" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "date" DATE NOT NULL DEFAULT CURRENT_DATE,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assessments_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "assessments_tenant_id_idx" ON "public"."assessments"("tenant_id");


