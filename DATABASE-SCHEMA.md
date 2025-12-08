# Database Schema

## Core Tables

### Organizations & Tenants

```sql
organizations (id, name, currency, settings)
tenants (id, organization_id, name, country_code, tier)
schools (id, tenant_id, name, type, settings)
```

### Users & Profiles

```sql
profiles (id, tenant_id, school_id, full_name, email, phone)
user_roles (id, user_id, tenant_id, school_id, role)
staff (id, profile_id, tenant_id, school_id, employee_number)
```

### Academic Structure

```sql
academic_years (id, tenant_id, name, start_date, end_date)
terms (id, academic_year_id, name, start_date, end_date)
classes (id, tenant_id, school_id, name, grade_level)
subjects (id, tenant_id, name, code)
```

### Students & Parents

```sql
students (id, profile_id, tenant_id, school_id, admission_number)
parents (id, profile_id, tenant_id)
parent_student_links (parent_id, student_id)
```

### Assessments & Grades

```sql
assessments (id, tenant_id, class_id, subject_id, title, type)
grades (id, assessment_id, student_id, score, grade)
report_cards (id, student_id, term_id, status)
```

### Financial

```sql
fee_structures (id, tenant_id, name, amount)
invoices (id, tenant_id, student_id, total_amount, status)
payments (id, invoice_id, amount, method, transaction_id)
```

## Row-Level Security

Every table has RLS policies:

```sql
-- Example: Students visible only within same tenant
CREATE POLICY "tenant_isolation" ON students
  FOR ALL USING (tenant_id = current_tenant_id());
```

## Key Relationships

```
Organization 1:N Tenant 1:N School 1:N Class 1:N Student
                              │
                              └── 1:N Staff
                              └── 1:N Subject
```

## Indexes

- All `tenant_id` columns indexed
- Foreign keys indexed
- Full-text search on names
- Composite indexes for common queries
