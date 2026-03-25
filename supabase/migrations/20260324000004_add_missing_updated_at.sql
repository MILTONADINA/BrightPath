-- ============================================================================
-- Migration: Add missing updated_at columns to all tables that have created_at
-- Date: 2026-03-24
-- Purpose: Ensure every table with created_at also has updated_at with an
--          auto-update trigger. The set_updated_at() function already exists
--          from migration 20260216000001.
-- ============================================================================

-- Use a DO block to dynamically find all public tables that have created_at
-- but are missing updated_at, add the column, and create the trigger.
DO $$
DECLARE
    tbl RECORD;
    trigger_name TEXT;
BEGIN
    FOR tbl IN
        SELECT c1.table_name
        FROM information_schema.columns c1
        WHERE c1.column_name = 'created_at'
          AND c1.table_schema = 'public'
          AND c1.table_name NOT IN (
              SELECT c2.table_name
              FROM information_schema.columns c2
              WHERE c2.column_name = 'updated_at'
                AND c2.table_schema = 'public'
          )
        ORDER BY c1.table_name
    LOOP
        -- Add updated_at column
        EXECUTE format(
            'ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now()',
            tbl.table_name
        );

        -- Create auto-update trigger
        trigger_name := 'trigger_set_updated_at_' || tbl.table_name;

        EXECUTE format(
            'DROP TRIGGER IF EXISTS %I ON public.%I',
            trigger_name, tbl.table_name
        );

        EXECUTE format(
            'CREATE TRIGGER %I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()',
            trigger_name, tbl.table_name
        );

        RAISE NOTICE 'Added updated_at column and trigger to public.%', tbl.table_name;
    END LOOP;
END;
$$;
