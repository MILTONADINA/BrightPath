# Role-Based Audit Quick Reference
## SchoolHub Production Testing

### Quick Navigation

| Role | Level | Test Account | Password | Routes to Test |
|------|-------|--------------|----------|----------------|
| Platform Admin | 11 | platform@admin.local | Test@2024! | /platform/* |
| Owner | 10 | owner@vendor.test | Test@2024! | /owner/*, /network/* |
| Admin | 9 | admin@a1.test | Test@2024! | /settings, /user-management, /students, /staff |
| Principal | 8 | principal@a1.test | Test@2024! | /analytics, /reports, grade release |
| Exam Officer | 7 | exam_officer@a1.test | Test@2024! | /grades, /assessments, /exams |
| HOD | 7 | hod@a1.test | Test@2024! | Department data, grade verification |
| Finance | 6 | finance@a1.test | Test@2024! | /fees, /payments, /invoices |
| Teacher | 5 | teacher1@a1.test | Test@2024! | /attendance, /courses, /grades |
| Parent | 3 | parent1@a1.test | Test@2024! | Own child data only |
| Student | 2 | student1@a1.test | Test@2024! | Own data only |

### Critical Test Focus Areas

#### Priority #1: User Management (Admin Role)
1. ✅ Single staff add
2. ✅ Bulk staff CSV import
3. ✅ Single student add
4. ✅ Bulk student CSV import
5. ✅ User invitations
6. ✅ RLS boundary testing

#### Priority #2: Finance Workflow (Finance Role)
1. ✅ Create invoice (single)
2. ✅ Create invoices (bulk)
3. ✅ Record payment (partial/full)
4. ✅ Receipt uniqueness
5. ✅ Student-only fee visibility

#### Priority #3: Grade Workflow (Multiple Roles)
1. ✅ Teacher: Enter grades
2. ✅ HOD: Verify department grades
3. ✅ Exam Officer: Final verification
4. ✅ Principal: Release to students/parents
5. ✅ Audit trail validation

#### Priority #4: RLS/Policy Enforcement (All Roles)
1. ✅ Cross-tenant access blocked
2. ✅ Cross-school access blocked (within org)
3. ✅ Cross-department access (HOD)
4. ✅ Cross-class access (Teacher)
5. ✅ Student/parent own-data-only

### Bulk Import Status

**Students**: 
- Path: `/students` → "Import Students" or "Bulk Add"
- Template: TBD (needs investigation)
- Required columns: TBD

**Staff**:
- Path: `/staff` → "Import Staff" or "Bulk Add"
- Template: TBD (needs investigation)
- Required columns: TBD

### Expected DB Changes per Operation

#### Add Staff (Single)
```
profiles ← 1 row (id, tenant_id, school_id, full_name, email, phone)
staff ← 1 row (profile_id, employee_number, department_id, hire_date)
user_roles ← 1 row (user_id=profile.id, tenant_id, school_id, role)
staff_departments ← 1 row (staff_id, department_id, is_primary=true)
```

#### Add Student (Single)
```
profiles ← 1 row (id, tenant_id, school_id, full_name, email, phone, date_of_birth)
students ← 1 row (profile_id, admission_number, guardian_*, medical_info)
enrollments ← 1 row (student_id, class_section_id, academic_year_id, status='active')
```

#### Create Invoice
```
invoices ← 1 row (student_id, invoice_number, total_amount, status='pending')
invoice_items ← N rows (invoice_id, description, amount)
```

#### Record Payment
```
payments ← 1 row (invoice_id, amount, payment_reference, status)
invoices UPDATE ← paid_amount += amount, status transition
```

### RLS Policy Checklist

| Table | Policy | Roles | Scope |
|-------|--------|-------|-------|
| profiles | view own tenant | all | tenant_id |
| staff | view own school | admin+ | school_id |
| students | view own school | admin+ | school_id |
| grades | teacher: own classes | teacher | class_section_id |
| grades | hod: own dept | hod | department_id |
| invoices | finance: own school | finance | school_id |
| invoices | student: own only | student | student_id → profile_id |

### State Machine Validations

#### Assessment Status Flow
```
draft → (anyone can edit)
  ↓ teacher submits
submitted → (teacher can't edit)
  ↓ HOD verifies
hod_verified → (locked to dept)
  ↓ exam officer verifies
exam_verified → (locked system-wide)
  ↓ principal releases
released → (visible to students/parents, immutable)
```

#### Invoice Status Flow
```
pending (paid_amount = 0)
  ↓ payment < total
partial (0 < paid_amount < total)
  ↓ payment = remaining
paid (paid_amount >= total)
```

### Error Logging Strategy

**Critical Errors to Log**:
1. 401/403 on valid role access
2. 500 on any user operation
3. RLS policy violations
4. Failed bulk imports (capture row errors)
5. State transition violations
6. Duplicate key violations

**Log Format**:
```
[ROLE] Admin
[ACTION] Bulk import staff CSV
[EXPECTED] 50 rows inserted
[ACTUAL] 35 rows inserted, 15 failed
[ERRORS] Row 5: duplicate email; Row 12: invalid phone format...
[DB STATE] profiles: +35, staff: +35, user_roles: +35
[SEVERITY] Medium
[FIX] Validate CSV format client-side before upload
```

### Seed Data Execution

**Steps**:
1. Navigate to `/owner/console` (must have owner role or platform_admin)
2. Click "Test Accounts" tab
3. Click "Run Smoke Seed" (fast, 10 students/school)
4. Wait for completion toast
5. Copy test account credentials from table
6. Begin role-by-role testing

**Expected Seed Output**:
- 2 organizations
- 4 schools (2 per org)
- 8 staff accounts per school (principal, admin, finance, exam officer, HOD, teacher1, teacher2, ICT)
- 6 parent accounts per school
- 2 spotlight students per school
- 10+ students per school (or 200 in full mode)

### Testing Methodology

**For Each Role**:
1. **Login** → Verify dashboard loads
2. **Navigation** → Check visible menu items
3. **Read Access** → View lists, details
4. **Write Access** → Create, update records
5. **Forbidden Access** → Try cross-scope operations (expect 403)
6. **Network Inspection** → Verify API calls filtered
7. **DB Validation** → Check row counts and data integrity
8. **Logout** → Verify session cleared

**Document**:
- URL attempted
- Action taken
- Expected result
- Actual result
- DB effect (query result)
- Network evidence (request/response)
- Console logs
- Severity: Blocker/High/Medium/Low
- Fix hint

---

*Quick Reference Guide for Efficient Testing*
*Use with ROLE_BASED_TEST_EXECUTION_LOG.md*
