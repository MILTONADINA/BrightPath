-- CreateEnum for guardian title
DO $$ BEGIN
 CREATE TYPE "public"."guardian_title" AS ENUM ('Mr', 'Mrs', 'Ms', 'Dr', 'Prof', 'Rev');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

-- CreateEnum for preferred contact method
DO $$ BEGIN
 CREATE TYPE "public"."contact_method" AS ENUM ('sms', 'email', 'phone_call', 'whatsapp', 'in_app');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

-- CreateEnum for relationship
DO $$ BEGIN
 CREATE TYPE "public"."guardian_relationship" AS ENUM ('mother', 'father', 'guardian', 'grandmother', 'grandfather', 'aunt', 'uncle', 'sibling', 'other');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

-- CreateEnum for custody rights
DO $$ BEGIN
 CREATE TYPE "public"."custody_rights" AS ENUM ('full', 'partial', 'none');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

-- CreateTable guardians
CREATE TABLE IF NOT EXISTS "public"."guardians" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID,
    "user_id" UUID,
    "title" "public"."guardian_title",
    "first_name" VARCHAR(255) NOT NULL,
    "last_name" VARCHAR(255) NOT NULL,
    "phone_primary" VARCHAR(20) NOT NULL,
    "phone_secondary" VARCHAR(20),
    "email" VARCHAR(255),
    "address" TEXT,
    "city" VARCHAR(100),
    "postal_code" VARCHAR(20),
    "occupation" VARCHAR(100),
    "employer" VARCHAR(255),
    "work_phone" VARCHAR(20),
    "national_id" VARCHAR(50),
    "photo_url" TEXT,
    "preferred_language" VARCHAR(10) NOT NULL DEFAULT 'en',
    "preferred_contact_method" "public"."contact_method" NOT NULL DEFAULT 'sms',
    "sms_opt_in" BOOLEAN NOT NULL DEFAULT true,
    "email_opt_in" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "guardians_pkey" PRIMARY KEY ("id")
);

-- CreateTable student_guardians (junction table)
CREATE TABLE IF NOT EXISTS "public"."student_guardians" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "guardian_id" UUID NOT NULL,
    "relationship" "public"."guardian_relationship" NOT NULL,
    "is_primary_contact" BOOLEAN NOT NULL DEFAULT false,
    "is_emergency_contact" BOOLEAN NOT NULL DEFAULT true,
    "can_pickup" BOOLEAN NOT NULL DEFAULT true,
    "custody_rights" "public"."custody_rights",
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_guardians_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "guardians_tenant_id_idx" ON "public"."guardians"("tenant_id");
CREATE INDEX "guardians_phone_primary_idx" ON "public"."guardians"("tenant_id", "phone_primary");
CREATE INDEX "guardians_user_id_idx" ON "public"."guardians"("user_id");
CREATE INDEX "guardians_organization_id_idx" ON "public"."guardians"("organization_id");

CREATE INDEX "student_guardians_tenant_id_idx" ON "public"."student_guardians"("tenant_id");
CREATE INDEX "student_guardians_student_id_idx" ON "public"."student_guardians"("student_id");
CREATE INDEX "student_guardians_guardian_id_idx" ON "public"."student_guardians"("guardian_id");

-- CreateUnique Constraint
CREATE UNIQUE INDEX "student_guardians_student_id_guardian_id_key" ON "public"."student_guardians"("student_id", "guardian_id");

-- AddForeignKey
ALTER TABLE "public"."guardians" ADD CONSTRAINT "guardians_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "public"."guardians" ADD CONSTRAINT "guardians_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "public"."guardians" ADD CONSTRAINT "guardians_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "public"."student_guardians" ADD CONSTRAINT "student_guardians_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "public"."student_guardians" ADD CONSTRAINT "student_guardians_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "public"."student_guardians" ADD CONSTRAINT "student_guardians_guardian_id_fkey" FOREIGN KEY ("guardian_id") REFERENCES "public"."guardians"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Enable Row Level Security
ALTER TABLE "public"."guardians" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."student_guardians" ENABLE ROW LEVEL SECURITY;

-- Create RLS Policies for guardians
CREATE POLICY "Users can view guardians in their tenant" ON "public"."guardians"
  FOR SELECT USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Admins can insert guardians" ON "public"."guardians"
  FOR INSERT WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Admins can update guardians" ON "public"."guardians"
  FOR UPDATE USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );

-- Create RLS Policies for student_guardians
CREATE POLICY "Users can view student_guardian links in their tenant" ON "public"."student_guardians"
  FOR SELECT USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );

CREATE POLICY "Admins can manage student_guardian links" ON "public"."student_guardians"
  FOR ALL USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );
