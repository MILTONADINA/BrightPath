# Migration Fixes Applied

## Date: 2025-01-30

### Files Deleted (Conflicts Removed)

1. ✅ `20240101000000_initial_core_schema.sql` - Conflicting migration with same timestamp
2. ✅ `20240101000000_complete_schema_template.sql` - Template file, not valid SQL
3. ✅ `FOREIGN_KEYS.sql` - Empty file
4. ✅ `ALL_FOREIGN_KEYS.sql` - Empty file
5. ✅ `foreign-keys.json` - JSON file, not SQL

### Fixes Applied to `20240101000000_complete_schema.sql`

#### 1. Removed Inline REFERENCES ✅
- **Issue:** Foreign keys defined inline in CREATE TABLE cause circular dependency errors
- **Fix:** Removed all `REFERENCES table(id)` from CREATE TABLE statements
- **Result:** All foreign keys now added at the end using ALTER TABLE

#### 2. Fixed Data Type Mismatches ✅
- **Issue:** Some foreign key columns were TEXT instead of UUID
- **Fixes:**
  - `class_teacher_id TEXT` → `class_teacher_id UUID`
  - `program_id TEXT` → `program_id UUID` (in class_sections, courses, etc.)
  - `teacher_id TEXT` → `teacher_id UUID` (in timetable_slots)
- **Result:** All foreign key columns now match the UUID type of referenced primary keys

#### 3. Fixed profiles.id Reference ✅
- **Issue:** `profiles.id` had inline reference to `auth.users(id)` which may not exist
- **Fix:** Removed inline reference, added at end with comment about Supabase requirement
- **Result:** Migration can run, but requires auth schema for profiles foreign key

#### 4. Fixed accessibility_preferences.user_id ✅
- **Issue:** Had inline reference to `profiles(id)`
- **Fix:** Removed inline reference, will be added at end if needed

#### 5. Removed Invalid CHECK Constraint ✅
- **Issue:** `terms_within_academic_year` used subquery (not allowed in PostgreSQL)
- **Fix:** Removed constraint, added comment explaining validation should be at application level

### Remaining Considerations

#### Supabase-Specific Dependencies
The migration assumes:
- `auth.users` table exists (Supabase auth schema)
- `auth.uid()` function exists (Supabase auth function)

**For plain Postgres Docker:**
- Comment out `profiles.id` foreign key to `auth.users`
- RLS policies using `auth.uid()` will fail - need to either:
  - Use Supabase Postgres image, OR
  - Create mock auth schema, OR
  - Remove/comment RLS policies

### Migration Structure (Current)

1. **Extensions** - uuid-ossp, pgcrypto
2. **Enums** - All 20 enum types
3. **Tables** - All 206 tables (no inline REFERENCES)
4. **Foreign Keys** - Added at end using ALTER TABLE
5. **Indexes** - Performance indexes
6. **RLS Policies** - Tenant isolation policies
7. **Triggers** - updated_at triggers

### Next Steps

1. ✅ Run `supabase db reset` to test migration
2. If errors occur, check:
   - Table creation order (circular dependencies)
   - Missing foreign key constraints
   - Data type mismatches
3. For plain Postgres, consider creating auth schema mock or removing auth-dependent features

