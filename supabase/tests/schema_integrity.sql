-- BrightPath Schema Integrity Tests
-- Run with: supabase test db

BEGIN;
SELECT plan(8);

-- Test 1: Every student has a valid tenant FK
SELECT col_not_null('public', 'students', 'tenant_id', 'students.tenant_id is NOT NULL');

-- Test 2: Every payment has a valid tenant FK
SELECT col_not_null('public', 'payments', 'tenant_id', 'payments.tenant_id is NOT NULL');

-- Test 3: Financial tables have deleted_at for soft delete
SELECT has_column('public', 'payments', 'deleted_at', 'payments has soft delete');
SELECT has_column('public', 'invoices', 'deleted_at', 'invoices has soft delete');
SELECT has_column('public', 'fee_structures', 'deleted_at', 'fee_structures has soft delete');

-- Test 4: Audit columns exist
SELECT has_column('public', 'students', 'created_at', 'students has created_at');
SELECT has_column('public', 'students', 'updated_at', 'students has updated_at');

-- Test 5: tenant_id is indexed on students
SELECT has_index('public', 'students', 'idx_students_tenant', 'students has tenant_id index');

SELECT finish();
ROLLBACK;
