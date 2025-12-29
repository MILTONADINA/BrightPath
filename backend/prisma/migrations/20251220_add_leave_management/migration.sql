-- CreateEnum for leave types
DO $$ BEGIN
 CREATE TYPE "public"."leave_type" AS ENUM ('annual', 'sick', 'maternity', 'paternity', 'bereavement', 'study', 'unpaid', 'other');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

-- CreateEnum for leave status
DO $$ BEGIN
 CREATE TYPE "public"."leave_status" AS ENUM ('pending', 'approved', 'rejected', 'cancelled');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

-- CreateTable leave_types configuration
CREATE TABLE IF NOT EXISTS "public"."leave_type_configs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "leave_type" "public"."leave_type" NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "days_per_year" INTEGER NOT NULL,
    "requires_attachment" BOOLEAN NOT NULL DEFAULT false,
    "max_consecutive_days" INTEGER,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "leave_type_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable staff_leave_requests
CREATE TABLE IF NOT EXISTS "public"."staff_leave_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "leave_type" "public"."leave_type" NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "days_requested" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "public"."leave_status" NOT NULL DEFAULT 'pending',
    "attachment_url" TEXT,
    "approved_by" UUID,
    "approved_at" TIMESTAMP(3),
    "rejection_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "staff_leave_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable leave_balances (track remaining days)
CREATE TABLE IF NOT EXISTS "public"."staff_leave_balances" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "leave_type" "public"."leave_type" NOT NULL,
    "academic_year_id" UUID,
    "total_days" INTEGER NOT NULL DEFAULT 0,
    "used_days" INTEGER NOT NULL DEFAULT 0,
    "remaining_days" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "staff_leave_balances_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "leave_type_configs_tenant_id_idx" ON "public"."leave_type_configs"("tenant_id");
CREATE UNIQUE INDEX "leave_type_configs_tenant_type_key" ON "public"."leave_type_configs"("tenant_id", "leave_type");

CREATE INDEX "staff_leave_requests_tenant_id_idx" ON "public"."staff_leave_requests"("tenant_id");
CREATE INDEX "staff_leave_requests_staff_id_idx" ON "public"."staff_leave_requests"("staff_id");
CREATE INDEX "staff_leave_requests_status_idx" ON "public"."staff_leave_requests"("status");
CREATE INDEX "staff_leave_requests_dates_idx" ON "public"."staff_leave_requests"("start_date", "end_date");

CREATE INDEX "staff_leave_balances_tenant_id_idx" ON "public"."staff_leave_balances"("tenant_id");
CREATE INDEX "staff_leave_balances_staff_id_idx" ON "public"."staff_leave_balances"("staff_id");
CREATE UNIQUE INDEX "staff_leave_balances_staff_type_year_key" ON "public"."staff_leave_balances"("staff_id", "leave_type", "academic_year_id");

-- AddForeignKey
ALTER TABLE "public"."leave_type_configs" ADD CONSTRAINT "leave_type_configs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "public"."staff_leave_requests" ADD CONSTRAINT "staff_leave_requests_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "public"."staff_leave_requests" ADD CONSTRAINT "staff_leave_requests_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "public"."staff_leave_balances" ADD CONSTRAINT "staff_leave_balances_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "public"."staff_leave_balances" ADD CONSTRAINT "staff_leave_balances_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Enable Row Level Security
ALTER TABLE "public"."leave_type_configs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."staff_leave_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."staff_leave_balances" ENABLE ROW LEVEL SECURITY;

-- Create RLS Policies
CREATE POLICY "Users can view leave configs in their tenant" ON "public"."leave_type_configs"
  FOR SELECT USING (
    tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid())
  );

CREATE POLICY "Staff can view their own leave requests" ON "public"."staff_leave_requests"
  FOR SELECT USING (
    tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid())
    AND (staff_id IN (SELECT id FROM public.staff WHERE user_id = auth.uid()) OR 
         auth.uid() IN (SELECT id FROM public.profiles WHERE role IN ('admin', 'principal', 'hr')))
  );

CREATE POLICY "Staff can create leave requests" ON "public"."staff_leave_requests"
  FOR INSERT WITH CHECK (
    tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid())
  );

CREATE POLICY "Staff can view their leave balances" ON "public"."staff_leave_balances"
  FOR SELECT USING (
    tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid())
    AND (staff_id IN (SELECT id FROM public.staff WHERE user_id = auth.uid()) OR 
         auth.uid() IN (SELECT id FROM public.profiles WHERE role IN ('admin', 'principal', 'hr')))
  );
