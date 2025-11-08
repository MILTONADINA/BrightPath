# Database Schema Documentation

## Overview

BrightPath uses PostgreSQL (via Supabase) with **146 tables** organized into functional modules. All tables implement **Row Level Security (RLS)** for tenant isolation and security.

## Schema Statistics

- **Total Tables:** 146
- **RLS Enabled:** 147 instances (100%+ coverage)
- **Policies Defined:** 361 policies
- **Migrations:** 124 migration files
- **Indexes:** 50+ performance indexes

## Core Modules

### 1. Authentication & Users

#### `profiles`
User profile information linked to auth.users

```sql
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  school_id UUID REFERENCES schools(id),
  tenant_id UUID REFERENCES tenants(id),
  role TEXT NOT NULL,
  phone TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS Policies:
-- 1. Users can view own profile
-- 2. Admins can view profiles in their tenant
-- 3. System can manage all profiles
```

#### `user_roles`
Role assignments with capabilities

```sql
CREATE TABLE user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id),
  role TEXT NOT NULL,
  tenant_id UUID REFERENCES tenants(id),
  capabilities JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 2. Multi-Tenancy

#### `tenants`
Top-level organization entity

```sql
CREATE TABLE tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  country_code TEXT NOT NULL DEFAULT 'KE',
  currency TEXT NOT NULL DEFAULT 'KES',
  tier TEXT NOT NULL DEFAULT 'free',
  active BOOLEAN DEFAULT true,
  settings JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### `schools`
Individual schools within a tenant

```sql
CREATE TABLE schools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id),
  name TEXT NOT NULL,
  address TEXT,
  phone TEXT,
  email TEXT,
  logo_url TEXT,
  settings JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 3. Academic Structure

#### `academic_years`
School years/terms

```sql
CREATE TABLE academic_years (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID REFERENCES schools(id),
  name TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_current BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### `programs`
Educational programs (e.g., Primary, Secondary)

```sql
CREATE TABLE programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID REFERENCES schools(id),
  name TEXT NOT NULL,
  code TEXT,
  level TEXT,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### `class_sections`
Individual classes

```sql
CREATE TABLE class_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID REFERENCES programs(id),
  academic_year_id UUID REFERENCES academic_years(id),
  name TEXT NOT NULL,
  capacity INTEGER,
  room TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### `courses`
Subjects/courses offered

```sql
CREATE TABLE courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID REFERENCES programs(id),
  name TEXT NOT NULL,
  code TEXT,
  credits INTEGER,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 4. Students

#### `students`
Student records

```sql
CREATE TABLE students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES profiles(id),
  admission_number TEXT NOT NULL UNIQUE,
  admission_date DATE,
  date_of_birth DATE,
  gender TEXT,
  status TEXT DEFAULT 'active',
  guardian_name TEXT,
  guardian_phone TEXT,
  guardian_email TEXT,
  guardian_relationship TEXT,
  medical_info TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes:
CREATE INDEX idx_students_admission ON students(admission_number);
CREATE INDEX idx_students_status ON students(status);
CREATE INDEX idx_students_profile ON students(profile_id);
```

#### `enrollments`
Student-class assignments

```sql
CREATE TABLE enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES students(id),
  class_section_id UUID REFERENCES class_sections(id),
  academic_year_id UUID REFERENCES academic_years(id),
  tenant_id UUID REFERENCES tenants(id),
  status TEXT DEFAULT 'active',
  enrollment_date DATE DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(student_id, class_section_id, academic_year_id)
);

-- Constraint: Enrollment date must be within academic year
CREATE TRIGGER validate_enrollment_date
  BEFORE INSERT OR UPDATE ON enrollments
  FOR EACH ROW EXECUTE FUNCTION check_enrollment_date_in_academic_year();
```

### 5. Assessments & Grades

#### `assessments`
Exams, tests, assignments

```sql
CREATE TABLE assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID REFERENCES courses(id),
  term_id UUID REFERENCES terms(id),
  title TEXT NOT NULL,
  type TEXT NOT NULL, -- 'exam', 'test', 'assignment'
  total_marks INTEGER NOT NULL,
  weight DECIMAL(5,2),
  due_date DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### `grades`
Student grades/scores

```sql
CREATE TABLE grades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES students(id),
  assessment_id UUID REFERENCES assessments(id),
  score DECIMAL(5,2) NOT NULL CHECK (score >= 0),
  remarks TEXT,
  graded_by UUID REFERENCES profiles(id),
  graded_at TIMESTAMPTZ,
  status TEXT DEFAULT 'draft',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Composite index for performance
CREATE INDEX idx_grades_student_term
ON grades(student_id, term_id, status)
WHERE status = 'principal_released';
```

### 6. Fees & Payments

#### `fee_structures`
Fee definitions

```sql
CREATE TABLE fee_structures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id),
  name TEXT NOT NULL,
  amount DECIMAL(10,2) NOT NULL CHECK (amount >= 0),
  frequency TEXT, -- 'once', 'term', 'year'
  academic_year_id UUID REFERENCES academic_years(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### `invoices`
Student fee invoices

```sql
CREATE TABLE invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES students(id),
  tenant_id UUID REFERENCES tenants(id),
  invoice_number TEXT NOT NULL UNIQUE,
  academic_year_id UUID REFERENCES academic_years(id),
  total_amount DECIMAL(10,2) NOT NULL,
  paid_amount DECIMAL(10,2) DEFAULT 0,
  balance DECIMAL(10,2) NOT NULL,
  status TEXT DEFAULT 'pending',
  due_date DATE,
  created_at TIMESTAMPTZ DEFAULT NOW(),

  CONSTRAINT check_paid_amount_not_exceeds_total
    CHECK (paid_amount <= total_amount),
  CONSTRAINT check_payment_amount_positive
    CHECK (total_amount > 0)
);

-- Trigger: Balance validation
CREATE TRIGGER ensure_invoice_balance_correct
  BEFORE INSERT OR UPDATE ON invoices
  FOR EACH ROW EXECUTE FUNCTION check_invoice_balance();
```

#### `payments`
Payment records

```sql
CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID REFERENCES invoices(id),
  amount DECIMAL(10,2) NOT NULL CHECK (amount > 0),
  method TEXT NOT NULL, -- 'mpesa', 'bank', 'cash'
  provider TEXT,
  phone_number TEXT,
  payment_reference TEXT,
  status TEXT DEFAULT 'pending',
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### `receipts`
Payment receipts

```sql
CREATE TABLE receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id UUID REFERENCES payments(id),
  receipt_number TEXT NOT NULL UNIQUE,
  amount DECIMAL(10,2) NOT NULL,
  issued_to TEXT,
  issued_by UUID REFERENCES profiles(id),
  issued_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE UNIQUE INDEX idx_receipts_receipt_number_unique
ON receipts(receipt_number);
```

### 7. Staff & Departments

#### `staff`
Staff/teacher records

```sql
CREATE TABLE staff (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES profiles(id),
  employee_number TEXT UNIQUE,
  department_id UUID REFERENCES departments(id),
  position TEXT,
  hire_date DATE,
  status TEXT DEFAULT 'active',
  qualifications JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### `departments`
School departments

```sql
CREATE TABLE departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID REFERENCES schools(id),
  name TEXT NOT NULL,
  code TEXT,
  head_id UUID REFERENCES staff(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 8. Timetable

#### `timetable_slots`
Class schedule slots

```sql
CREATE TABLE timetable_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_section_id UUID REFERENCES class_sections(id),
  course_id UUID REFERENCES courses(id),
  teacher_id UUID REFERENCES profiles(id),
  term_id UUID REFERENCES terms(id),
  day_of_week INTEGER CHECK (day_of_week BETWEEN 1 AND 7),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  room TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(class_section_id, day_of_week, start_time, end_time)
);

-- Performance index for teacher schedules
CREATE INDEX idx_timetable_teacher_day
ON timetable_slots(teacher_id, day_of_week, start_time);
```

### 9. Communication

#### `communications`
Messages and notifications

```sql
CREATE TABLE communications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  channel TEXT NOT NULL, -- 'sms', 'email', 'whatsapp', 'in-app'
  recipients JSONB NOT NULL,
  sent_by UUID REFERENCES profiles(id),
  sent_at TIMESTAMPTZ,
  status TEXT DEFAULT 'draft',
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### `notifications`
Individual notification records

```sql
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id),
  user_id UUID REFERENCES profiles(id),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  channel TEXT NOT NULL,
  read BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for unread notifications
CREATE INDEX idx_notifications_unread
ON notifications(user_id, read)
WHERE read = false;
```

### 10. Subscriptions & Billing

#### `plan_templates`
Subscription plan definitions

```sql
CREATE TABLE plan_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  tier TEXT NOT NULL,
  monthly_price DECIMAL(10,2) NOT NULL,
  annual_price DECIMAL(10,2) NOT NULL,
  features JSONB,
  parameters JSONB,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### `plan_instances`
Active subscriptions

```sql
CREATE TABLE plan_instances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id),
  template_id UUID REFERENCES plan_templates(id),
  status TEXT DEFAULT 'active',
  cadence TEXT DEFAULT 'monthly',
  monthly_price DECIMAL(10,2),
  start_date DATE NOT NULL,
  end_date DATE,
  template_snapshot JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

#### `usage_snapshots_daily`
Usage tracking for billing

```sql
CREATE TABLE usage_snapshots_daily (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id),
  snapshot_date DATE NOT NULL,
  seats_used INTEGER DEFAULT 0,
  sms_sent INTEGER DEFAULT 0,
  whatsapp_sent INTEGER DEFAULT 0,
  storage_gb DECIMAL(10,2) DEFAULT 0,
  api_calls INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(tenant_id, snapshot_date)
);
```

### 11. Audit & Security

#### `security_audit_log`
Security events tracking

```sql
CREATE TABLE security_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL,
  user_id UUID REFERENCES auth.users(id),
  tenant_id UUID REFERENCES tenants(id),
  ip_address TEXT,
  user_agent TEXT,
  metadata JSONB,
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for efficient querying
CREATE INDEX idx_security_audit_log_tenant_id ON security_audit_log(tenant_id);
CREATE INDEX idx_security_audit_log_severity ON security_audit_log(severity);
CREATE INDEX idx_security_audit_log_created_at ON security_audit_log(created_at DESC);
```

## RLS Policy Patterns

### Pattern 1: Tenant Isolation
```sql
CREATE POLICY "Tenant isolation"
ON table_name FOR ALL
USING (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()));
```

### Pattern 2: Role-Based Access
```sql
CREATE POLICY "Admins full access"
ON table_name FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.tenant_id = table_name.tenant_id
    AND profiles.role IN ('admin', 'principal', 'owner')
  )
);
```

### Pattern 3: Own Records
```sql
CREATE POLICY "Users manage own records"
ON table_name FOR ALL
USING (user_id = auth.uid());
```

## Performance Indexes

### Composite Indexes for Common Queries

```sql
-- Student lookup by status and tenant
CREATE INDEX idx_students_tenant_status
ON students(tenant_id, status)
WHERE status = 'active';

-- Fee collection report
CREATE INDEX idx_invoices_term_status
ON invoices(tenant_id, academic_year_id, status, total_amount);

-- Attendance rate calculation
CREATE INDEX idx_attendance_student_range
ON attendance(student_id, date, status)
WHERE status IN ('present', 'late');

-- Grades for term reports
CREATE INDEX idx_grades_student_term_composite
ON grades(student_id, term_id, status)
WHERE status = 'principal_released';
```

## Data Integrity Constraints

### Triggers

1. **Balance Validation**
   - Ensures invoice balance = total - paid

2. **Enrollment Date Validation**
   - Ensures enrollment dates fall within academic year

3. **Updated_at Timestamp**
   - Auto-updates on record modification

### Check Constraints

```sql
-- Positive amounts
CHECK (amount > 0)

-- Valid date ranges
CHECK (end_date > start_date)

-- Score within range
CHECK (score >= 0 AND score <= total_marks)

-- Day of week range
CHECK (day_of_week BETWEEN 1 AND 7)
```

## Migration Strategy

Migrations are managed by Lovable Cloud (Supabase) and are:
- Version controlled in `supabase/migrations/`
- Auto-applied on deployment
- Never manually edited
- Reversible where possible

## Backup & Recovery

- **Automatic Backups:** Daily (Supabase managed)
- **Point-in-Time Recovery:** Available
- **Retention:** 30 days
- **Manual Backups:** Available via Supabase dashboard

## Query Optimization Tips

1. **Always filter by tenant_id first**
   ```sql
   WHERE tenant_id = $1 AND ...
   ```

2. **Use covering indexes for frequent queries**
   ```sql
   CREATE INDEX idx_name ON table(col1, col2)
   INCLUDE (col3, col4);
   ```

3. **Avoid SELECT \* in production queries**
   - Select only needed columns

4. **Use prepared statements**
   - Prevents SQL injection
   - Improves performance

5. **Leverage RLS for security**
   - Don't add manual tenant filters
   - RLS handles it automatically

---

For more details on specific tables or to explore the schema interactively, use the Supabase Table Editor or run:

```sql
-- List all tables
SELECT tablename FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- View table structure
\d+ table_name
```

