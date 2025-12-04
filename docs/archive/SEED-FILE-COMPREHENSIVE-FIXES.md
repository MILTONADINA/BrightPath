# Seed File Comprehensive Fixes

## Date: 2025-01-30

### Summary

Fixed all compatibility issues between `supabase/seed.sql` and `supabase/migrations/20240101000000_complete_schema.sql`.

### Issues Fixed

#### 1. terms table ✅
- **Issue:** Seed tried to insert `tenant_id` (doesn't exist)
- **Fix:** Removed `tenant_id`, added `term_number` column
- **Migration columns:** `academic_year_id`, `created_at`, `end_date`, `id`, `is_current`, `name`, `start_date`, `term_number`

#### 2. classes table ✅
- **Issue:** Seed referenced non-existent `classes` table
- **Fix:** Removed `INSERT INTO classes` statement
- **Note:** `class_sections` references `programs` directly, not `classes`

#### 3. class_sections table ✅
- **Issue:** Seed used `class_id` (doesn't exist), missing `school_id`
- **Fix:** Changed to `program_id`, added `school_id`
- **Migration columns:** `program_id UUID NOT NULL`, `school_id UUID`, `tenant_id UUID`

#### 4. plan_catalog table ✅
- **Issue:** Column mismatch
- **Seed had:** `tier_name`, `name`, `description`, `price`, `billing_cadence`, `status`
- **Migration has:** `annual_price`, `monthly_price`, `display_name`, `tier_name`, `is_active`, `sort_order`, `trial_days`
- **Fix:** Updated to use correct columns

#### 5. feature_flags table ✅
- **Issue:** Column mismatch
- **Seed had:** `name`, `description`, `tier_required`, `is_enabled`
- **Migration has:** `key`, `value` (JSONB), `description`
- **Fix:** Updated to use `key` and `value` (as JSONB)

#### 6. courses table ✅
- **Issue:** Seed tried to insert `tenant_id` (doesn't exist)
- **Fix:** Removed `tenant_id` from INSERT
- **Migration columns:** `code`, `created_at`, `credits`, `department_id`, `description`, `id`, `name`, `program_id`, `school_id`

#### 7. enrollments table ✅
- **Issue:** Seed tried to insert `tenant_id` (doesn't exist), `class_section_id` is TEXT not UUID
- **Fix:** Removed `tenant_id`, cast UUID to TEXT for `class_section_id`
- **Migration columns:** `academic_year_id`, `class_section_id TEXT NOT NULL`, `created_at`, `enrollment_date`, `id`, `status`, `student_id`

#### 8. student_parents → student_guardians ✅
- **Issue:** Table name mismatch, column type mismatch
- **Fix:** Changed to `student_guardians`, `guardian_id TEXT` (not UUID)
- **Migration:** `student_guardians` with `guardian_id TEXT NOT NULL`

#### 9. invoices table ✅
- **Issue:** Missing required `school_id`, missing `invoice_date`
- **Fix:** Added `school_id` and `invoice_date` to INSERT
- **Migration columns:** `created_at`, `created_by`, `due_date`, `id`, `invoice_date TEXT`, `invoice_number`, `notes`, `paid_amount`, `school_id UUID NOT NULL`, `status`, `student_id`, `tenant_id`, `term_id`, `total_amount`, `updated_at`

### Seed File Status

✅ **All INSERT statements now match migration schema**

### Remaining Notes

1. **User-dependent data** (profiles, user_roles, students, staff) is commented out - requires auth users first
2. **Data type inconsistencies** in migration:
   - `class_section_id` is TEXT in several tables (should be UUID for referential integrity)
   - Some foreign keys use TEXT instead of UUID
3. **Missing tables:** Some tables referenced in comments don't exist (e.g., `classes`)

### Next Steps

1. Run `supabase db reset` to apply migration
2. Run seed file (or let Supabase auto-seed if configured)
3. Create auth users via Supabase Auth
4. Uncomment user-dependent seed data
5. Consider fixing data type inconsistencies in migration (TEXT → UUID for foreign keys)

