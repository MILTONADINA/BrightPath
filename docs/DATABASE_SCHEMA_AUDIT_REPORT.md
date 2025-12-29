# Database Schema Audit Report
**BrightPath / SchoolHub Africa - Missing Tables & Columns Analysis**

**Date:** 2025-01-27  
**Status:** 🔍 **AUDIT COMPLETE - NO EDITS MADE**

---

## Executive Summary

**Database Status:** ✅ **179 tables created**  
**BLUEPRINT Compliance:** ⚠️ **4 missing tables, 3 column mismatches identified**

---

## Missing Tables

### ❌ **1. `student_programs` Table - MISSING**

**BLUEPRINT Requirement:**
- **Section:** 2.17 Tertiary Education Tables
- **Purpose:** Student enrollment in degree/diploma programs
- **Key Fields:**
  - `id`, `tenant_id`, `student_id`, `program_id`
  - `admission_number` (unique within tenant)
  - `admission_year`, `expected_graduation_year`
  - `current_year`, `current_semester`
  - `program_status` (active, deferred, suspended, graduated, withdrawn, discontinued)
  - `cumulative_gpa`, `credits_completed`
  - `graduation_date`, `thesis_title`, `supervisor_id`

**Current State:**
- ✅ `student_program_enrollments` table exists (similar but different structure)
- ❌ Missing `student_programs` table as specified in BLUEPRINT

**Impact:**
- `transcripts` table references `student_program_id` (BLUEPRINT) but uses `enrollment_id` (actual)
- `research_projects` references `student_program_id` (BLUEPRINT) but uses `student_program_enrollment_id` (actual)

---

### ❌ **2. `departments_tertiary` Table - MISSING**

**BLUEPRINT Requirement:**
- **Section:** 2.17 Tertiary Education Tables
- **Purpose:** Academic departments within faculties (different from K-12 staff departments)
- **Key Fields:**
  - `id`, `tenant_id`, `organization_id`, `faculty_id`
  - `department_name`, `department_code`
  - `hod_id` (Head of Department)
  - `description`, `is_active`

**Current State:**
- ✅ `departments` table exists (for K-12 staff departments)
- ❌ Missing `departments_tertiary` table for tertiary academic departments

**Impact:**
- Tertiary programs cannot reference academic departments properly
- Faculty → Department → Program hierarchy incomplete

---

### ❌ **3. `competencies` Table - MISSING**

**BLUEPRINT Requirement:**
- **Section:** 2.17 Tertiary Education Tables
- **Purpose:** Competency-based training units for TVETs
- **Key Fields:**
  - `id`, `tenant_id`, `program_id`
  - `competency_code` (NITA code or internal code)
  - `competency_title`, `description`
  - `level` (1-6 NITA levels)
  - `credit_hours`, `theory_hours`, `practical_hours`
  - `is_core`, `prerequisites` (JSON)

**Current State:**
- ✅ `competency_units` table exists (similar structure)
- ❌ Missing `competencies` table as specified in BLUEPRINT

**Impact:**
- TVET competency tracking may work but doesn't match BLUEPRINT specification
- Foreign key references may be incorrect

---

### ❌ **4. `student_competency_assessments` Table - MISSING**

**BLUEPRINT Requirement:**
- **Section:** 2.17 Tertiary Education Tables
- **Purpose:** Track competency achievement for TVET students
- **Key Fields:**
  - `id`, `tenant_id`, `student_program_id`, `competency_id`
  - `assessment_date`, `assessor_id`
  - `theory_result` (competent, not_yet_competent, pending)
  - `practical_result` (competent, not_yet_competent, pending)
  - `overall_result` (competent, not_yet_competent)

**Current State:**
- ✅ `competency_assessments` table exists (similar structure)
- ❌ Missing `student_competency_assessments` table as specified in BLUEPRINT

**Impact:**
- Competency assessment tracking may work but doesn't match BLUEPRINT specification
- Foreign key references may be incorrect

---

## Column Mismatches

### ⚠️ **1. `transcripts` Table - Column Mismatch**

**BLUEPRINT Specification:**
- `student_program_id` (UUID, Foreign Key, Required)

**Actual Database:**
- `enrollment_id` (UUID) - references `student_program_enrollments.id`

**Impact:** Foreign key reference doesn't match BLUEPRINT specification

---

### ⚠️ **2. `research_projects` Table - Column Mismatch**

**BLUEPRINT Specification:**
- `student_program_id` (UUID, Foreign Key, Required)

**Actual Database:**
- `student_program_enrollment_id` (UUID) - references `student_program_enrollments.id`

**Impact:** Foreign key reference doesn't match BLUEPRINT specification

---

### ⚠️ **3. `students` Table - Extra Columns (Not in BLUEPRINT)**

**BLUEPRINT Specification:**
- No guardian fields in `students` table
- Guardian information should be in `student_guardians` table

**Actual Database:**
- `guardian_email` (text)
- `guardian_name` (text)
- `guardian_phone` (text)
- `guardian_relationship` (text)

**Impact:** Data model doesn't match BLUEPRINT - guardian info should be normalized to `student_guardians` table

---

## Summary

### Missing Tables (4)
1. ❌ `student_programs`
2. ❌ `departments_tertiary`
3. ❌ `competencies`
4. ❌ `student_competency_assessments`

### Column Mismatches (3)
1. ⚠️ `transcripts.student_program_id` → uses `enrollment_id`
2. ⚠️ `research_projects.student_program_id` → uses `student_program_enrollment_id`
3. ⚠️ `students` table has guardian fields (should be in `student_guardians`)

### Existing Similar Tables
- ✅ `student_program_enrollments` (similar to `student_programs` but different structure)
- ✅ `departments` (for K-12 staff, not tertiary academic)
- ✅ `competency_units` (similar to `competencies` but different name)
- ✅ `competency_assessments` (similar to `student_competency_assessments` but different name)

### Additional Tables (Not in BLUEPRINT)
- ⚠️ `schools` table exists (BLUEPRINT specifies `organizations` only)
  - Both `schools` and `organizations` tables exist
  - May be legacy table or alias - needs clarification

---

## Recommendations

### Priority 1: Critical Missing Tables
1. **Create `student_programs` table** - Required for proper tertiary education tracking
2. **Create `departments_tertiary` table** - Required for faculty/department hierarchy

### Priority 2: TVET Competency Tables
3. **Rename or create `competencies` table** - Align with BLUEPRINT naming
4. **Rename or create `student_competency_assessments` table** - Align with BLUEPRINT naming

### Priority 3: Column Alignment
5. **Update `transcripts` table** - Change `enrollment_id` to `student_program_id` (after creating `student_programs`)
6. **Update `research_projects` table** - Change `student_program_enrollment_id` to `student_program_id`
7. **Remove guardian columns from `students` table** - Normalize to `student_guardians` table

---

**Audit Date:** 2025-01-27  
**Status:** ✅ **AUDIT COMPLETE - NO EDITS MADE**  
**Action Required:** Create migration to add missing tables and align column names

