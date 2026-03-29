-- Add soft delete (deleted_at) to financial and academic record models
-- These records must NEVER be hard-deleted — they form the audit trail

ALTER TABLE "public"."payments" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMPTZ(6);
ALTER TABLE "public"."invoices" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMPTZ(6);
ALTER TABLE "public"."credit_notes" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMPTZ(6);
ALTER TABLE "public"."fee_structures" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMPTZ(6);
ALTER TABLE "public"."student_enrollments" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMPTZ(6);
ALTER TABLE "public"."grades" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMPTZ(6);
