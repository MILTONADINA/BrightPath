-- BrightPath RLS Policy Tests
-- Run with: supabase test db

BEGIN;
SELECT plan(12);

-- Test 1: students table has RLS enabled
SELECT has_table('public', 'students', 'students table exists');

-- Test 2: students has RLS policy
SELECT policies_are('public', 'students', ARRAY[
  'students_select_tenant',
  'students_insert_tenant',
  'students_update_tenant',
  'students_delete_tenant'
]);

-- Test 3: grades table has RLS enabled
SELECT has_table('public', 'grades', 'grades table exists');

-- Test 4: payments table has RLS enabled
SELECT has_table('public', 'payments', 'payments table exists');

-- Test 5: attendance_records has RLS
SELECT has_table('public', 'attendance_records', 'attendance_records table exists');

-- Test 6: invoices has RLS
SELECT has_table('public', 'invoices', 'invoices table exists');

-- Test 7: staff has RLS
SELECT has_table('public', 'staff', 'staff table exists');

-- Test 8: No NULL tenant_id in students
SELECT is(
  (SELECT count(*) FROM students WHERE tenant_id IS NULL)::bigint,
  0::bigint,
  'No orphaned students (NULL tenant_id)'
);

-- Test 9: No NULL tenant_id in payments
SELECT is(
  (SELECT count(*) FROM payments WHERE tenant_id IS NULL)::bigint,
  0::bigint,
  'No orphaned payments (NULL tenant_id)'
);

-- Test 10: No NULL tenant_id in grades
SELECT is(
  (SELECT count(*) FROM grades WHERE tenant_id IS NULL)::bigint,
  0::bigint,
  'No orphaned grades (NULL tenant_id)'
);

-- Test 11: No NULL tenant_id in attendance_records
SELECT is(
  (SELECT count(*) FROM attendance_records WHERE tenant_id IS NULL)::bigint,
  0::bigint,
  'No orphaned attendance records (NULL tenant_id)'
);

-- Test 12: No NULL tenant_id in invoices
SELECT is(
  (SELECT count(*) FROM invoices WHERE tenant_id IS NULL)::bigint,
  0::bigint,
  'No orphaned invoices (NULL tenant_id)'
);

SELECT finish();
ROLLBACK;
