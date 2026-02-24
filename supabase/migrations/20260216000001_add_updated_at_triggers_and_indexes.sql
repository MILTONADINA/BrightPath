-- ============================================================
-- Migration: Add updated_at auto-update triggers and missing indexes
-- Date: 2026-02-16
-- Purpose: 
--   1. Create a reusable trigger function for auto-updating updated_at
--   2. Apply it to all tables that have an updated_at column
--   3. Add missing unique constraints
--   4. Add missing composite indexes for common query patterns
-- ============================================================

-- ============================================================
-- 1. CREATE REUSABLE TRIGGER FUNCTION
-- ============================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================
-- 2. APPLY updated_at TRIGGER TO ALL TABLES WITH updated_at COLUMN
-- ============================================================
-- This uses a DO block to dynamically find all tables with updated_at
-- and create triggers for them (skipping tables that already have one).
DO $$
DECLARE
    tbl RECORD;
    trigger_name TEXT;
BEGIN
    FOR tbl IN
        SELECT table_schema, table_name
        FROM information_schema.columns
        WHERE column_name = 'updated_at'
          AND table_schema = 'public'
          AND table_name NOT IN ('schema_migrations')
        ORDER BY table_name
    LOOP
        trigger_name := 'trigger_set_updated_at_' || tbl.table_name;
        
        -- Drop existing trigger if it exists (idempotent)
        EXECUTE format(
            'DROP TRIGGER IF EXISTS %I ON %I.%I',
            trigger_name, tbl.table_schema, tbl.table_name
        );
        
        -- Create the trigger
        EXECUTE format(
            'CREATE TRIGGER %I BEFORE UPDATE ON %I.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()',
            trigger_name, tbl.table_schema, tbl.table_name
        );
        
        RAISE NOTICE 'Created updated_at trigger on %.%', tbl.table_schema, tbl.table_name;
    END LOOP;
END;
$$;

-- ============================================================
-- 3. ADD MISSING UNIQUE CONSTRAINTS
-- ============================================================

-- Students: admission_number must be unique per tenant
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'uq_students_tenant_admission_number'
    ) THEN
        ALTER TABLE public.students
        ADD CONSTRAINT uq_students_tenant_admission_number
        UNIQUE (tenant_id, admission_number);
    END IF;
EXCEPTION WHEN others THEN
    RAISE NOTICE 'Could not add uq_students_tenant_admission_number: %', SQLERRM;
END;
$$;

-- Users: email must be unique across system (already may exist)
-- user_roles: one role per user per tenant (prevent duplicate assignments)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'uq_user_roles_user_role_tenant'
    ) THEN
        ALTER TABLE public.user_roles
        ADD CONSTRAINT uq_user_roles_user_role_tenant
        UNIQUE (user_id, role, tenant_id);
    END IF;
EXCEPTION WHEN others THEN
    RAISE NOTICE 'Could not add uq_user_roles_user_role_tenant: %', SQLERRM;
END;
$$;

-- Invoices: invoice_number must be unique per tenant
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'uq_invoices_tenant_invoice_number'
    ) THEN
        ALTER TABLE public.invoices
        ADD CONSTRAINT uq_invoices_tenant_invoice_number
        UNIQUE (tenant_id, invoice_number);
    END IF;
EXCEPTION WHEN others THEN
    RAISE NOTICE 'Could not add uq_invoices_tenant_invoice_number: %', SQLERRM;
END;
$$;

-- ============================================================
-- 4. ADD MISSING COMPOSITE INDEXES FOR COMMON QUERIES
-- ============================================================

-- Students: Common query pattern is filter by tenant + status + name
CREATE INDEX IF NOT EXISTS idx_students_tenant_status
    ON public.students (tenant_id, current_status);

CREATE INDEX IF NOT EXISTS idx_students_tenant_status_created
    ON public.students (tenant_id, current_status, created_at DESC);

-- Attendance: Common query is by class + date
CREATE INDEX IF NOT EXISTS idx_attendance_records_class_date
    ON public.attendance_records (class_id, date);

CREATE INDEX IF NOT EXISTS idx_attendance_records_student_date
    ON public.attendance_records (student_id, date DESC);

-- Grades: Common query is by student + subject + term
CREATE INDEX IF NOT EXISTS idx_grades_student_subject
    ON public.grades (student_id, subject_id);

CREATE INDEX IF NOT EXISTS idx_grades_student_term
    ON public.grades (student_id, term_id);

-- Invoices: Common query is by student + status
CREATE INDEX IF NOT EXISTS idx_invoices_student_status
    ON public.invoices (student_id, status);

CREATE INDEX IF NOT EXISTS idx_invoices_tenant_status_due
    ON public.invoices (tenant_id, status, due_date);

-- Payments: Common query is by invoice + status
CREATE INDEX IF NOT EXISTS idx_payments_invoice_status
    ON public.payments (invoice_id, status);

CREATE INDEX IF NOT EXISTS idx_payments_tenant_created
    ON public.payments (tenant_id, created_at DESC);

-- Messages: Common query is by recipient + read status
CREATE INDEX IF NOT EXISTS idx_messages_recipient_read
    ON public.messages (recipient_id, read);

-- Audit logs: Common query is by tenant + timestamp
CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_created
    ON public.audit_logs (tenant_id, created_at DESC);

-- User roles: Common query is by user
CREATE INDEX IF NOT EXISTS idx_user_roles_user
    ON public.user_roles (user_id);

-- Timetable slots: Common query is by class + day
CREATE INDEX IF NOT EXISTS idx_timetable_slots_class_day
    ON public.timetable_slots (class_id, day_of_week);

-- ============================================================
-- 5. ADD CHECK CONSTRAINTS FOR ENUM-LIKE COLUMNS
-- ============================================================

-- Students: validate status values
DO $$
BEGIN
    ALTER TABLE public.students
    ADD CONSTRAINT chk_students_status
    CHECK (current_status IN ('active', 'inactive', 'graduated', 'transferred', 'suspended', 'expelled', 'withdrawn', 'deceased'));
EXCEPTION WHEN others THEN
    RAISE NOTICE 'Could not add chk_students_status: %', SQLERRM;
END;
$$;

-- Invoices: validate status values
DO $$
BEGIN
    ALTER TABLE public.invoices
    ADD CONSTRAINT chk_invoices_status
    CHECK (status IN ('draft', 'sent', 'pending', 'paid', 'partial', 'overdue', 'cancelled', 'void', 'refunded'));
EXCEPTION WHEN others THEN
    RAISE NOTICE 'Could not add chk_invoices_status: %', SQLERRM;
END;
$$;

-- Payments: validate status values
DO $$
BEGIN
    ALTER TABLE public.payments
    ADD CONSTRAINT chk_payments_status
    CHECK (status IN ('pending', 'completed', 'failed', 'cancelled', 'refunded', 'verified'));
EXCEPTION WHEN others THEN
    RAISE NOTICE 'Could not add chk_payments_status: %', SQLERRM;
END;
$$;

-- Payments: amount must be positive
DO $$
BEGIN
    ALTER TABLE public.payments
    ADD CONSTRAINT chk_payments_amount_positive
    CHECK (amount > 0);
EXCEPTION WHEN others THEN
    RAISE NOTICE 'Could not add chk_payments_amount_positive: %', SQLERRM;
END;
$$;

-- Grades: score must not exceed max_score
DO $$
BEGIN
    ALTER TABLE public.grades
    ADD CONSTRAINT chk_grades_score_range
    CHECK (score >= 0 AND (max_score IS NULL OR score <= max_score));
EXCEPTION WHEN others THEN
    RAISE NOTICE 'Could not add chk_grades_score_range: %', SQLERRM;
END;
$$;
