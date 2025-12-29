-- CreateEnum for blood group
DO $$ BEGIN
 CREATE TYPE "public"."blood_group" AS ENUM ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

-- CreateEnum for genotype (African-specific for sickle cell awareness)
DO $$ BEGIN
 CREATE TYPE "public"."genotype" AS ENUM ('AA', 'AS', 'AC', 'SS', 'SC');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

-- CreateTable student_medical_records
CREATE TABLE IF NOT EXISTS "public"."student_medical_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "student_id" UUID NOT NULL UNIQUE,
    "blood_group" "public"."blood_group",
    "genotype" "public"."genotype",
    "known_allergies" TEXT,
    "current_medications" TEXT,
    "medical_conditions" TEXT,
    "disabilities" TEXT,
    "immunization_status" JSONB DEFAULT '[]',
    "insurance_provider" VARCHAR(255),
    "insurance_policy_number" VARCHAR(100),
    "emergency_medical_contact" VARCHAR(255),
    "special_dietary_requirements" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "student_medical_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "student_medical_records_student_id_key" ON "public"."student_medical_records"("student_id");
CREATE INDEX "student_medical_records_tenant_id_idx" ON "public"."student_medical_records"("tenant_id");

-- AddForeignKey
ALTER TABLE "public"."student_medical_records" ADD CONSTRAINT "student_medical_records_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "public"."student_medical_records" ADD CONSTRAINT "student_medical_records_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Enable Row Level Security
ALTER TABLE "public"."student_medical_records" ENABLE ROW LEVEL SECURITY;

-- Create RLS Policies for medical records (strict access control)
CREATE POLICY "Only authorized users can view medical records" ON "public"."student_medical_records"
  FOR SELECT USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
      AND (
        role IN ('admin', 'nurse', 'principal')
        OR id IN (
          SELECT guardian_id FROM public.student_guardians WHERE student_id = student_medical_records.student_id
        )
      )
    )
  );

CREATE POLICY "Only admins and nurses can insert medical records" ON "public"."student_medical_records"
  FOR INSERT WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'nurse', 'principal')
    )
  );

CREATE POLICY "Only admins and nurses can update medical records" ON "public"."student_medical_records"
  FOR UPDATE USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'nurse', 'principal')
    )
  );

-- Add medical_records relation to students table (via foreign key)
COMMENT ON TABLE "public"."student_medical_records" IS 'Stores confidential student medical information with strict access controls';
COMMENT ON COLUMN "public"."student_medical_records"."genotype" IS 'Genotype for sickle cell awareness (African-specific)';
COMMENT ON COLUMN "public"."student_medical_records"."immunization_status" IS 'JSON array of vaccination records: [{vaccine: string, date: string, doses: number}]';
