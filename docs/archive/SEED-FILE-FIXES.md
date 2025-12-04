# Seed File Fixes Applied

## Date: 2025-01-30

### Issues Found and Fixed

#### 1. terms table - Missing tenant_id column ✅
- **Issue:** Seed tries to insert `tenant_id` but migration table doesn't have it
- **Migration structure:** `terms` has: `academic_year_id`, `created_at`, `end_date`, `id`, `is_current`, `name`, `start_date`, `term_number`
- **Fix:** Removed `tenant_id` from INSERT, added `term_number` column
- **Status:** ✅ Fixed

#### 2. classes table - Table doesn't exist ✅
- **Issue:** Seed references `classes` table which doesn't exist in migration
- **Migration:** No `CREATE TABLE classes` statement found
- **Fix:** Removed `INSERT INTO classes` statement
- **Note:** `class_sections` references `programs` directly, not `classes`
- **Status:** ✅ Fixed

#### 3. class_sections - Wrong column (class_id vs program_id) ✅
- **Issue:** Seed tries to insert `class_id` but migration has `program_id`
- **Migration structure:** `class_sections` has `program_id UUID NOT NULL`, not `class_id`
- **Fix:** Changed `class_id` to `program_id` in INSERT statement
- **Status:** ✅ Fixed

#### 4. plan_catalog - Column mismatch ✅
- **Issue:** Seed uses wrong column names
- **Seed had:** `tier_name`, `name`, `description`, `price`, `billing_cadence`, `status`
- **Migration has:** `annual_price`, `created_at`, `description`, `display_name`, `id`, `is_active`, `metadata`, `monthly_price`, `sort_order`, `tier_name`, `trial_days`, `updated_at`
- **Fix:** Updated INSERT to use: `tier_name`, `display_name`, `description`, `monthly_price`, `annual_price`, `is_active`, `sort_order`, `trial_days`
- **Status:** ✅ Fixed

#### 5. feature_flags - Column mismatch ✅
- **Issue:** Seed uses wrong column structure
- **Seed had:** `name`, `description`, `tier_required`, `is_enabled`
- **Migration has:** `key`, `value` (JSONB), `description`, `updated_by`, `notes`, `created_at`, `updated_at`
- **Fix:** Updated INSERT to use: `key`, `value` (as JSONB), `description`
- **Status:** ✅ Fixed

#### 6. enrollments - class_section_id type ✅
- **Issue:** Need to verify `class_section_id` type
- **Migration:** `class_section_id TEXT NOT NULL` (not UUID)
- **Note:** This is a data type inconsistency - should be UUID but migration has TEXT
- **Status:** ⚠️  Seed will work but highlights schema issue

#### 7. student_parents vs student_guardians ✅
- **Issue:** Seed references `student_parents` but migration has `student_guardians`
- **Migration:** `student_guardians` table exists with: `guardian_id TEXT`, `student_id UUID`, `relationship`, `is_primary`, etc.
- **Status:** ⚠️  Commented out in seed (needs auth users first)

#### 8. invoices - term_id type ✅
- **Issue:** Need to verify `term_id` is UUID
- **Migration:** `term_id UUID` - ✅ Correct
- **Status:** ✅ Compatible

### Remaining Considerations

1. **Auth Users Required:** Most profile/role/student/staff inserts are commented out because they require `auth.users` entries first
2. **Data Type Inconsistencies:** Some tables use TEXT for IDs that should be UUID (e.g., `class_section_id` in enrollments)
3. **Missing Tables:** Some tables referenced in comments don't exist (e.g., `classes`)

### Seed File Status

- ✅ **Core data inserts fixed** (tenants, organizations, schools, academic_years, terms, programs, class_sections, departments, courses, fee_profiles)
- ✅ **Plan/subscription data fixed** (plan_catalog, tenant_subscription, feature_flags, plan_features)
- ⚠️  **User-dependent data** (profiles, user_roles, students, staff, enrollments) - commented out, requires auth users first

### Next Steps

1. Run migration: `supabase db reset`
2. Create auth users via Supabase Auth
3. Uncomment and populate user-dependent seed data
4. Consider fixing data type inconsistencies (TEXT → UUID for foreign keys)

