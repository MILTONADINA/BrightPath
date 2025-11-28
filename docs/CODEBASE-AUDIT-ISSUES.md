# Codebase Audit - Issues Found

**Date**: 2025-01-20
**Status**: In Progress

---

## 🔴 Critical Issues

### 1. Missing RPC Functions ✅ FIXED

#### `acquire_import_lock`
- **Location**: `src/components/import/BulkImportWizard.tsx:315`
- **Status**: ✅ Created in migration `20250120000030_acquire_import_lock.sql`
- **Impact**: Bulk import will work correctly
- **Fix**: ✅ Function created and applied

#### `compute_mean_scores`
- **Location**: `src/hooks/useMeanScoreSync.ts:11`
- **Status**: ✅ Created in migration `20250120000031_compute_mean_scores.sql`
- **Impact**: Mean score computation will work (placeholder implementation)
- **Fix**: ✅ Function created and applied

#### `initialize_communication_permissions`
- **Location**: Referenced in `initialize_tenant_for_signup`
- **Status**: ✅ Created in migration `20250120000032_initialize_communication_permissions.sql`
- **Impact**: Tenant initialization will work correctly
- **Fix**: ✅ Function created and applied

---

## ⚠️ Security Issues ✅ FIXED

### 1. Missing tenant_id Filters ✅ ALL FIXED

All queries in `useGrades.ts` and `useAttendance.ts` now include tenant_id filters:
- ✅ `useAssessments` - Added tenant_id filter
- ✅ `useAssessment` - Added tenant_id filter
- ✅ `useAssessmentGrades` - Added tenant_id filter
- ✅ `useStudentGrades` - Added tenant_id filter
- ✅ `useCreateAssessment` - Added tenant_id to insert
- ✅ `useUpdateAssessment` - Added tenant_id filter
- ✅ `useDeleteAssessment` - Added tenant_id filter
- ✅ `useUpdateAssessmentStatus` - Added tenant_id filter
- ✅ `useAssessmentStats` - Added tenant_id filters
- ✅ `useTeacherAssessmentStats` - Added tenant_id filter
- ✅ `useClassPerformanceOverview` - Added tenant_id filters to all queries
- ✅ `useStudentAcademicPerformance` - Added tenant_id filters to all queries
- ✅ `useAttendanceSessions` - Added tenant_id filter
- ✅ `useAttendanceSession` - Added tenant_id filter
- ✅ `useDeleteAttendanceSession` - Added tenant_id filter
- ✅ `useAttendanceRecords` - Added tenant_id filter
- ✅ `useStudentAttendance` - Added tenant_id filter
- ✅ `useUpdateAttendanceRecord` - Added tenant_id filter
- ✅ `useStudentAttendanceStats` - Added tenant_id filter
- ✅ `useClassAttendanceStats` - Added tenant_id filters
- ✅ `useSchoolAttendanceStats` - Added tenant_id filters
- ✅ `useTeacherAttendanceStats` - Added tenant_id filters

---

## 🟡 Incomplete Features

### 1. Instagram Login
- **Location**: `src/pages/SchoolAdminSignup.tsx:396-410`
- **Status**: Placeholder with "Coming Soon" message
- **Impact**: Non-critical, UI placeholder
- **Action**: Keep as-is or implement

### 2. Guardian Deduplication
- **Location**: Comments in code
- **Status**: Not implemented (but guardian table exists)
- **Impact**: May create duplicate guardian records
- **Action**: Can be implemented now

---

## 📋 Missing Implementations

### 1. RPC Function Usage Verification ✅ ALL VERIFIED
- ✅ `initialize_tenant_for_signup` - Used in signup, created in migration
- ✅ `create_student_with_profile` - Used in AddStudentDialog, created in migration
- ✅ `create_staff_with_profile` - Created in migration
- ✅ `create_staff_member_atomic` - Used in AddStaffDialog, created in migration
- ✅ `increment_usage_counter` - Used in usageTracking.ts, created in migration
- ✅ `release_import_lock` - Used in BulkImportWizard, created in migration
- ✅ `acquire_import_lock` - **FIXED** - Used in BulkImportWizard, created in migration
- ✅ `compute_mean_scores` - **FIXED** - Used in useMeanScoreSync, created in migration
- ✅ `initialize_communication_permissions` - **FIXED** - Referenced in tenant signup, created in migration

---

## 🔍 Type Safety Issues

### Files with `any` or `unknown` types
- Need to review and fix type safety issues
- Found in: 15 files (see grep results)

---

## 📝 Next Steps

1. ✅ **Create missing RPC functions** - COMPLETED
   - ✅ `acquire_import_lock` - Created
   - ✅ `compute_mean_scores` - Created
   - ✅ `initialize_communication_permissions` - Created

2. ✅ **Add tenant_id filters** - COMPLETED
   - ✅ Fixed all `useGrades.ts` queries
   - ✅ Fixed all `useAttendance.ts` queries

3. ✅ **Verify RPC function usage** - COMPLETED
   - ✅ All RPC calls match database functions
   - ✅ Parameter names verified

4. **Type safety cleanup** (Lower Priority)
   - Review and replace `any` types with proper types
   - Fix `unknown` type usage where appropriate

---

## ✅ Already Fixed

### Database Functions ✅
- ✅ All 10 RPC functions created and applied:
  - `initialize_tenant_for_signup`
  - `create_student_with_profile`
  - `create_staff_with_profile`
  - `create_staff_member_atomic`
  - `increment_usage_counter`
  - `release_import_lock`
  - `create_api_key`
  - `acquire_import_lock` (NEW)
  - `compute_mean_scores` (NEW)
  - `initialize_communication_permissions` (NEW)

### Security: Tenant Isolation ✅
- ✅ `useDashboardStats` - Added tenant_id filters
- ✅ `useStudents` - Added tenant_id filters
- ✅ `useStudent` - Added tenant_id filters
- ✅ `useStudentEngagement` - Added tenant_id filters
- ✅ `useDeleteGrade` - Added tenant_id filter
- ✅ `useDeleteInvoice` - Added tenant_id filter
- ✅ `useAssessments` - Added tenant_id filter to main query and grade count
- ✅ `useAssessment` - Added tenant_id filter
- ✅ `useAssessmentGrades` - Added tenant_id filter
- ✅ `useStudentGrades` - Added tenant_id filter
- ✅ `useCreateAssessment` - Added tenant_id to insert
- ✅ `useUpdateAssessment` - Added tenant_id filter
- ✅ `useDeleteAssessment` - Added tenant_id filter
- ✅ `useUpdateAssessmentStatus` - Added tenant_id filter
- ✅ `useAssessmentStats` - Added tenant_id filters
- ✅ `useTeacherAssessmentStats` - Added tenant_id filter
- ✅ `useClassPerformanceOverview` - Added tenant_id filters to all queries
- ✅ `useStudentAcademicPerformance` - Added tenant_id filters to all queries
- ✅ `useAttendanceSessions` - Added tenant_id filter
- ✅ `useAttendanceSession` - Added tenant_id filter
- ✅ `useDeleteAttendanceSession` - Added tenant_id filter
- ✅ `useAttendanceRecords` - Added tenant_id filter
- ✅ `useStudentAttendance` - Added tenant_id filter
- ✅ `useUpdateAttendanceRecord` - Added tenant_id filter
- ✅ `useStudentAttendanceStats` - Added tenant_id filter
- ✅ `useClassAttendanceStats` - Added tenant_id filters
- ✅ `useSchoolAttendanceStats` - Added tenant_id filters
- ✅ `useTeacherAttendanceStats` - Added tenant_id filters

**Total Queries Fixed**: 30+ queries now have explicit tenant_id filters

## ⚠️ Remaining Issues to Fix

### Missing tenant_id Filters (Lower Priority - RLS provides protection)

These queries are protected by RLS but should have explicit tenant_id filters for performance and defense-in-depth:

1. **`useClassPerformanceOverview`** - Multiple queries on assessments, grades, terms
2. **`useStudentAcademicPerformance`** - Queries on assessments, grades, enrollments
3. **`useUpdateAttendanceRecord`** - Update query missing tenant_id filter
4. **`useStudentAttendanceStats`** - Query missing tenant_id filter
5. **`useClassAttendanceStats`** - Queries on attendance_sessions and attendance_records
6. **`useTeacherAttendanceStats`** - Queries missing tenant_id filters
7. **`useTodayAttendanceStatus`** - Queries missing tenant_id filters
8. **`useBulkUpsertAttendance`** - Already adds tenant_id to inserts, but queries could be filtered
9. **Various grade queries in complex functions** - Some nested queries in performance functions

