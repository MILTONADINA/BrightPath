-- Add missing leave management tables

-- Create leave_type_configs if not exists
CREATE TABLE IF NOT EXISTS "public"."leave_type_configs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "leave_type" VARCHAR(50) NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "days_per_year" INTEGER NOT NULL,
    "requires_attachment" BOOLEAN NOT NULL DEFAULT false,
    "max_consecutive_days" INTEGER,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leave_type_configs_pkey" PRIMARY KEY ("id")
);

-- Create staff_leave_balances if not exists
CREATE TABLE IF NOT EXISTS "public"."staff_leave_balances" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "leave_type" VARCHAR(50) NOT NULL,
    "academic_year_id" UUID,
    "total_days" INTEGER NOT NULL DEFAULT 0,
    "used_days" INTEGER NOT NULL DEFAULT 0,
    "remaining_days" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_leave_balances_pkey" PRIMARY KEY ("id")
);

-- Add indexes
CREATE INDEX IF NOT EXISTS "leave_type_configs_tenant_id_idx" ON "public"."leave_type_configs"("tenant_id");
CREATE UNIQUE INDEX IF NOT EXISTS "leave_type_configs_tenant_type_key" ON "public"."leave_type_configs"("tenant_id", "leave_type");

CREATE INDEX IF NOT EXISTS "staff_leave_balances_tenant_id_idx" ON "public"."staff_leave_balances"("tenant_id");
CREATE INDEX IF NOT EXISTS "staff_leave_balances_staff_id_idx" ON "public"."staff_leave_balances"("staff_id");
CREATE UNIQUE INDEX IF NOT EXISTS "staff_leave_balances_staff_type_year_key" ON "public"."staff_leave_balances"("staff_id", "leave_type", COALESCE("academic_year_id", '00000000-0000-0000-0000-000000000000'::uuid));

-- Add foreign keys
ALTER TABLE "public"."leave_type_configs" 
  ADD CONSTRAINT IF NOT EXISTS "leave_type_configs_tenant_id_fkey" 
  FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "public"."staff_leave_balances" 
  ADD CONSTRAINT IF NOT EXISTS "staff_leave_balances_tenant_id_fkey" 
  FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "public"."staff_leave_balances" 
  ADD CONSTRAINT IF NOT EXISTS "staff_leave_balances_staff_id_fkey" 
  FOREIGN KEY ("staff_id") REFERENCES "public"."staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Add days_requested column to staff_leave_requests if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'staff_leave_requests' 
        AND column_name = 'days_requested'
    ) THEN
        ALTER TABLE "public"."staff_leave_requests" 
        ADD COLUMN "days_requested" INTEGER;
        
        -- Populate with total_days value
        UPDATE "public"."staff_leave_requests" 
        SET "days_requested" = "total_days";
    END IF;
END $$;

-- Add attachment_url column as alias to supporting_document_url
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'staff_leave_requests' 
        AND column_name = 'attachment_url'
    ) THEN
        ALTER TABLE "public"."staff_leave_requests" 
        ADD COLUMN "attachment_url" TEXT;
    END IF;
END $$;

COMMENT ON TABLE "public"."leave_type_configs" IS 'Configuration for different types of leave (annual, sick, etc.)';
COMMENT ON TABLE "public"."staff_leave_balances" IS 'Tracks leave balance for each staff member by leave type';
