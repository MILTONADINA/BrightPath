# Complete Database Setup Guide for BrightPath SchoolHub

**Purpose:** This document provides the complete database schema, policies, functions, and migrations required for the BrightPath SchoolHub application to function correctly in Lovable Cloud (Supabase).

**Critical:** This database setup is **VITAL** for system functionality. All tables, policies, functions, and constraints must be applied exactly as specified.

---

## Table of Contents

1. [Database Overview](#database-overview)
2. [Enums](#enums)
3. [Core Tables](#core-tables)
4. [Row Level Security (RLS) Policies](#row-level-security-rls-policies)
5. [Database Functions](#database-functions)
6. [Migrations Order](#migrations-order)
7. [Critical Constraints](#critical-constraints)
8. [Indexes](#indexes)
9. [Sequences](#sequences)

---

## Database Overview

- **Database Type:** PostgreSQL (via Supabase)
- **Total Tables:** 146+ tables
- **RLS Enabled:** 100% (all tables)
- **Total RLS Policies:** 361+ policies
- **Migrations:** 182 migration files (apply in chronological order)
- **Schemas:** `public` (main), `platform` (if needed)

### Key Principles

1. **Multi-Tenant Isolation:** All tenant-scoped tables MUST include `tenant_id` column
2. **RLS Enforcement:** All tables have RLS enabled with tenant-aware policies
3. **Auth Integration:** `profiles.id` MUST reference `auth.users(id)` - never reference `auth.users` directly
4. **Data Integrity:** Foreign keys use appropriate `ON DELETE` actions (CASCADE or SET NULL)
5. **Timestamps:** All timestamps use `TIMESTAMPTZ` (never `TIMESTAMP` without time zone)

---

## Enums

All enums must be created before tables that reference them:

```sql
-- App Roles
CREATE TYPE app_role AS ENUM (
  'vendor', 'platform_admin', 'owner', 'admin', 'principal', 
  'exam_officer', 'finance', 'hod', 'teacher', 'parent', 
  'student', 'school_admin'
);

-- Assessment Status
CREATE TYPE assessment_status AS ENUM (
  'draft', 'published', 'submitted', 'verified', 'released', 
  'hod_verified', 'exam_verified'
);

-- Billing
CREATE TYPE billing_cadence AS ENUM ('monthly', 'annual');
CREATE TYPE billing_cycle AS ENUM ('weekly', 'monthly', 'yearly');

-- Delegation Permissions
CREATE TYPE delegation_permission AS ENUM (
  'verify_grades', 'approve_courses', 'send_communications', 
  'view_reports', 'manage_staff'
);

-- Feature Types
CREATE TYPE feature_type AS ENUM ('capability', 'parameter', 'addon');

-- Institution Levels
CREATE TYPE institution_level AS ENUM (
  'preschool', 'primary', 'secondary', 'tertiary', 'vocational', 
  'tvet', 'university'
);

-- Invoice Status
CREATE TYPE invoice_status AS ENUM (
  'draft', 'pending', 'paid', 'overdue', 'cancelled', 'partial'
);

-- Organization Roles
CREATE TYPE org_role AS ENUM ('org_admin', 'org_billing', 'school_admin');

-- Payment Methods
CREATE TYPE payment_method AS ENUM (
  'mpesa', 'mtn_momo', 'airtel_money', 'cash', 'card', 'bank_transfer'
);

-- Payment Status
CREATE TYPE payment_status AS ENUM (
  'pending', 'completed', 'failed', 'refunded'
);

-- Plan Status
CREATE TYPE plan_status AS ENUM ('active', 'archived', 'draft');

-- Plan Tiers
CREATE TYPE plan_tier AS ENUM (
  'free', 'basic', 'standard', 'advanced', 'starter', 'growth', 
  'enterprise', 'custom'
);

-- Pricing Rule Types
CREATE TYPE pricing_rule_type AS ENUM (
  'multi_school', 'annual_prepay', 'institution_multiplier', 'custom'
);

-- Request Status
CREATE TYPE request_status AS ENUM (
  'pending', 'approved', 'rejected', 'cancelled'
);

-- Student Status
CREATE TYPE student_status AS ENUM (
  'active', 'suspended', 'graduated', 'withdrawn'
);

-- Subscription Status
CREATE TYPE subscription_status AS ENUM (
  'active', 'cancelled', 'suspended', 'trial'
);

-- Tenant Tiers
CREATE TYPE tenant_tier AS ENUM (
  'free', 'silver', 'gold', 'platinum', 'diamond', 'custom'
);

-- Transfer Status
CREATE TYPE transfer_status AS ENUM (
  'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'
);
```

---

## Core Tables

### 1. Organizations

Top-level organizations that can have multiple tenants:

```sql
CREATE TABLE public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  name TEXT NOT NULL,
  currency TEXT,
  billing_contact_email TEXT,
  billing_contact_phone TEXT,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Enable RLS
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX idx_tenants_organization_id ON public.tenants(organization_id);
```

### 2. Tenants

Tenants (schools/institutions) - multi-tenant isolation:

```sql
CREATE TABLE public.tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  subdomain TEXT UNIQUE,
  institution_level institution_level,
  tier tenant_tier DEFAULT 'free' NOT NULL,
  billing_cycle billing_cycle DEFAULT 'monthly' NOT NULL,
  country_code TEXT CHECK (country_code IN ('KE', 'NG', 'UG', 'ZA', 'TZ', 'RW', 'GH', 'ET')),
  currency TEXT NOT NULL DEFAULT 'KES',
  active BOOLEAN DEFAULT true,
  trial_ends_at TIMESTAMPTZ,
  region TEXT DEFAULT 'af-south-1',
  custom_domain TEXT,
  network_id UUID REFERENCES public.networks(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Enable RLS
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX idx_tenants_organization_id ON public.tenants(organization_id);
CREATE INDEX idx_tenants_network ON public.tenants(network_id);
```

### 3. Schools

Schools within a tenant:

```sql
CREATE TABLE public.schools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT CHECK (type IN ('primary', 'secondary', 'university', 'mixed')),
  region TEXT,
  address TEXT,
  phone TEXT,
  email TEXT,
  logo_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Enable RLS
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
```

### 4. Profiles

**CRITICAL:** User profiles - NEVER reference auth.users directly in application code:

```sql
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  school_id UUID REFERENCES public.schools(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  avatar_url TEXT,
  date_of_birth DATE,
  gender TEXT CHECK (gender IN ('male', 'female', 'other')),
  address TEXT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX idx_profiles_tenant ON public.profiles(tenant_id);
CREATE INDEX idx_profiles_school ON public.profiles(school_id);
```

**CRITICAL CONSTRAINT:** `profiles.id` MUST be PRIMARY KEY and reference `auth.users(id) ON DELETE CASCADE`. This is the link between Supabase Auth and application data.

### 5. User Roles

User roles within tenants/schools - separate table for security:

```sql
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  school_id UUID REFERENCES public.schools(id) ON DELETE SET NULL,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  role app_role NOT NULL,
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  UNIQUE(user_id, tenant_id, school_id, role, COALESCE(department_id, '00000000-0000-0000-0000-000000000000'::uuid))
);

-- Enable RLS
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX idx_user_roles_user_id ON public.user_roles(user_id);
CREATE INDEX idx_user_roles_tenant_id ON public.user_roles(tenant_id);
CREATE INDEX idx_user_roles_school_id ON public.user_roles(school_id);
CREATE INDEX idx_user_roles_department ON public.user_roles(department_id);
```

**CRITICAL CONSTRAINT:** `user_roles.tenant_id` MUST be NOT NULL - required for RLS policies to work correctly.

### 6. Academic Years

```sql
CREATE TABLE public.academic_years (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_current BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  UNIQUE(school_id, name)
);

-- Enable RLS
ALTER TABLE public.academic_years ENABLE ROW LEVEL SECURITY;
```

### 7. Terms

```sql
CREATE TABLE public.terms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year_id UUID NOT NULL REFERENCES public.academic_years(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  term_number INTEGER NOT NULL CHECK (term_number BETWEEN 1 AND 3),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_current BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Enable RLS
ALTER TABLE public.terms ENABLE ROW LEVEL SECURITY;
```

### 8. Students

```sql
CREATE TABLE public.students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  admission_number TEXT UNIQUE NOT NULL,
  admission_date DATE DEFAULT CURRENT_DATE,
  status student_status DEFAULT 'active' NOT NULL,
  guardian_name TEXT,
  guardian_phone TEXT,
  guardian_email TEXT,
  guardian_relationship TEXT,
  medical_info TEXT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Enable RLS
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX idx_students_profile ON public.students(profile_id);
CREATE INDEX idx_students_admission ON public.students(admission_number);
CREATE INDEX idx_students_status ON public.students(status);
```

### 9. Staff

```sql
CREATE TABLE public.staff (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  employee_number TEXT UNIQUE NOT NULL,
  hire_date DATE,
  department TEXT,
  qualification TEXT,
  specialization TEXT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Enable RLS
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;
```

### 10. Assessments

```sql
CREATE TABLE public.assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_section_id UUID NOT NULL REFERENCES public.class_sections(id) ON DELETE CASCADE,
  course_id UUID REFERENCES public.courses(id),
  term_id UUID NOT NULL REFERENCES public.terms(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  assessment_type TEXT NOT NULL CHECK (assessment_type IN ('exam', 'test', 'assignment', 'project', 'practical')),
  date DATE,
  total_marks NUMERIC(5,2) CHECK (total_marks > 0),
  passing_marks NUMERIC(5,2),
  status assessment_status DEFAULT 'draft' NOT NULL,
  workflow_status TEXT,
  created_by UUID REFERENCES public.profiles(id),
  exam_verified_by UUID REFERENCES public.profiles(id),
  exam_verified_at TIMESTAMPTZ,
  exam_comments TEXT,
  hod_verified_by UUID REFERENCES public.profiles(id),
  hod_verified_at TIMESTAMPTZ,
  hod_comments TEXT,
  released_by UUID REFERENCES public.profiles(id),
  released_at TIMESTAMPTZ,
  release_comments TEXT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Enable RLS
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
```

### 11. Grades

```sql
CREATE TABLE public.grades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  score NUMERIC(5,2) NOT NULL CHECK (score >= 0),
  grade TEXT,
  remarks TEXT,
  submitted_by UUID REFERENCES public.profiles(id),
  submitted_at TIMESTAMPTZ,
  verified_by UUID REFERENCES public.profiles(id),
  verified_at TIMESTAMPTZ,
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  UNIQUE(assessment_id, student_id)
);

-- Enable RLS
ALTER TABLE public.grades ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX idx_grades_assessment ON public.grades(assessment_id);
CREATE INDEX idx_grades_student ON public.grades(student_id);
```

### 12. Invoices

```sql
CREATE TABLE public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number TEXT UNIQUE NOT NULL,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  term_id UUID NOT NULL REFERENCES public.terms(id) ON DELETE CASCADE,
  total_amount NUMERIC(10,2) NOT NULL CHECK (total_amount >= 0),
  paid_amount NUMERIC(10,2) DEFAULT 0 CHECK (paid_amount >= 0),
  due_date DATE,
  status invoice_status DEFAULT 'pending' NOT NULL,
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Enable RLS
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX idx_invoices_student ON public.invoices(student_id);
```

### 13. Payments

```sql
CREATE TABLE public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_reference TEXT UNIQUE NOT NULL,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  amount NUMERIC(10,2) NOT NULL CHECK (amount > 0),
  method payment_method NOT NULL,
  provider TEXT,
  transaction_ref TEXT,
  phone_number TEXT,
  status payment_status DEFAULT 'pending' NOT NULL,
  metadata JSONB,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Enable RLS
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX idx_payments_invoice ON public.payments(invoice_id);
CREATE INDEX idx_payments_status ON public.payments(status);
```

### 14. Audit Logs

```sql
CREATE TABLE public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  user_id UUID REFERENCES auth.users(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  old_values JSONB,
  new_values JSONB,
  ip_address TEXT,
  user_agent TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX idx_audit_logs_tenant_created ON public.audit_logs(tenant_id, created_at DESC);
CREATE INDEX idx_audit_logs_user ON public.audit_logs(user_id, created_at DESC);
CREATE INDEX idx_audit_logs_action ON public.audit_logs(action);
CREATE INDEX idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);
```

### 15. Subscription Invoices

```sql
CREATE TABLE public.subscription_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
  plan_instance_id UUID REFERENCES public.plan_instances(id) ON DELETE SET NULL,
  invoice_number TEXT NOT NULL UNIQUE,
  billing_period_start TIMESTAMPTZ NOT NULL,
  billing_period_end TIMESTAMPTZ NOT NULL,
  due_date TIMESTAMPTZ,
  issued_at TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  last_reminder_sent_at TIMESTAMPTZ,
  reminder_count INTEGER DEFAULT 0,
  subtotal NUMERIC(10,2),
  tax_amount NUMERIC(10,2),
  total_amount NUMERIC(10,2) NOT NULL,
  paid_amount NUMERIC(10,2),
  currency TEXT NOT NULL DEFAULT 'KES',
  status TEXT NOT NULL DEFAULT 'pending',
  line_items JSONB,
  usage_snapshot JSONB,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Enable RLS
ALTER TABLE public.subscription_invoices ENABLE ROW LEVEL SECURITY;
```

### 16. User Accessibility Preferences

```sql
CREATE TABLE public.user_accessibility_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  high_contrast BOOLEAN DEFAULT false,
  large_text BOOLEAN DEFAULT false,
  reduce_motion BOOLEAN DEFAULT false,  -- Note: reduce_motion (not reduced_motion)
  screen_reader_mode BOOLEAN DEFAULT false,
  keyboard_navigation BOOLEAN DEFAULT true,
  focus_indicators BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.user_accessibility_preferences ENABLE ROW LEVEL SECURITY;
```

**CRITICAL:** Column name is `reduce_motion` (not `reduced_motion`).

---

## Row Level Security (RLS) Policies

**CRITICAL:** All tables MUST have RLS enabled. Policies enforce tenant isolation and role-based access.

### Core Policy Patterns

#### 1. Profiles Policies

```sql
-- Users can view own profile
CREATE POLICY "Users view own profile" ON profiles
FOR SELECT USING (
  id = auth.uid()
  AND tenant_id = public.get_user_tenant(auth.uid())
);

-- Admins can view all profiles in their tenant
CREATE POLICY "Admins view all profiles" ON profiles
FOR SELECT USING (
  public.has_role(auth.uid(), 'admin')
  AND tenant_id = public.get_user_tenant(auth.uid())
);

-- Users can update own profile
CREATE POLICY "Users update own profile" ON profiles
FOR UPDATE USING (
  id = auth.uid()
  AND tenant_id = public.get_user_tenant(auth.uid())
);
```

#### 2. Tenant-Scoped Tables Pattern

For tables with `tenant_id` column:

```sql
-- Example: Students table
CREATE POLICY "Users view students in tenant" ON students
FOR SELECT USING (
  tenant_id = public.get_user_tenant(auth.uid())
);

-- Admins can manage students in their tenant
CREATE POLICY "Admins manage students in tenant" ON students
FOR ALL USING (
  public.has_role(auth.uid(), 'admin')
  AND tenant_id = public.get_user_tenant(auth.uid())
);
```

#### 3. Service Role Bypass

For system operations:

```sql
CREATE POLICY "Service role can manage all" ON [table_name]
FOR ALL USING (auth.jwt() ->> 'role' = 'service_role');
```

#### 4. Audit Logs Policies

```sql
-- Admins can view audit logs in their tenant
CREATE POLICY "Admins view audit logs" ON audit_logs
FOR SELECT USING (
  tenant_id = public.get_user_tenant(auth.uid())
  AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'owner'))
);

-- System can insert audit logs
CREATE POLICY "System insert audit logs" ON audit_logs
FOR INSERT WITH CHECK (true);
```

### Complete RLS Policy Reference

See migration files in `supabase/migrations/` for complete RLS policy definitions. Key migrations:

- `20250121000000_add_tenant_isolation_to_base_rls_policies.sql` - Core tenant isolation
- `20250122000001_fix_all_security_vulnerabilities.sql` - Security hardening

---

## Database Functions

### 1. get_user_tenant

**CRITICAL:** Get user's tenant_id from their profile (SECURITY DEFINER to bypass RLS):

```sql
CREATE OR REPLACE FUNCTION public.get_user_tenant(_user_id UUID)
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
STABLE
AS $$
  SELECT tenant_id FROM public.profiles WHERE id = _user_id;
$$;
```

### 2. has_role

**CRITICAL:** Check if user has a specific role (SECURITY DEFINER to bypass RLS):

```sql
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  );
$$;
```

### 3. initialize_tenant_for_signup

**CRITICAL:** Initialize tenant, organization, school, and profile for new user signup:

```sql
CREATE OR REPLACE FUNCTION public.initialize_tenant_for_signup(
  p_school_name TEXT,
  p_country_code TEXT,
  p_currency TEXT,
  p_school_type TEXT,
  p_full_name TEXT,
  p_email TEXT
)
RETURNS TABLE(tenant_id UUID, school_id UUID)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_org_id UUID;
  v_tenant_id UUID;
  v_school_id UUID;
  v_user_id UUID;
BEGIN
  -- Get current user ID
  v_user_id := auth.uid();
  
  -- Create organization
  INSERT INTO public.organizations (name, currency)
  VALUES (p_school_name, p_currency)
  RETURNING id INTO v_org_id;
  
  -- Create tenant
  INSERT INTO public.tenants (
    organization_id, name, country_code, currency, institution_level
  )
  VALUES (
    v_org_id, p_school_name, p_country_code, p_currency, p_school_type::institution_level
  )
  RETURNING id INTO v_tenant_id;
  
  -- Create school
  INSERT INTO public.schools (tenant_id, name, type)
  VALUES (v_tenant_id, p_school_name, p_school_type)
  RETURNING id INTO v_school_id;
  
  -- Create profile
  INSERT INTO public.profiles (id, tenant_id, school_id, full_name, email)
  VALUES (v_user_id, v_tenant_id, v_school_id, p_full_name, p_email);
  
  -- Assign owner role
  INSERT INTO public.user_roles (user_id, tenant_id, school_id, role)
  VALUES (v_user_id, v_tenant_id, v_school_id, 'owner');
  
  RETURN QUERY SELECT v_tenant_id, v_school_id;
END;
$$;
```

### 4. generate_receipt_number

Generate unique sequential receipt number:

```sql
CREATE OR REPLACE FUNCTION public.generate_receipt_number(p_tenant_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_next_val BIGINT;
BEGIN
  -- Get next sequence value
  SELECT nextval('receipt_number_seq') INTO v_next_val;
  
  -- Format as REC-YYYYMMDD-XXXXX
  RETURN 'REC-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(v_next_val::TEXT, 5, '0');
END;
$$;
```

### 5. update_updated_at_column

Trigger function to automatically update `updated_at` timestamp:

```sql
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;
```

### 6. cleanup_old_audit_logs

Cleanup old audit logs (data retention):

```sql
CREATE OR REPLACE FUNCTION public.cleanup_old_audit_logs()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.audit_logs
  WHERE created_at < NOW() - INTERVAL '90 days';
END;
$$;
```

---

## Migrations Order

**CRITICAL:** Migrations MUST be applied in chronological order (by filename timestamp).

All migration files are in `supabase/migrations/`. Key migrations:

1. **Initial Schema** (20250930*): Core tables, enums, initial RLS policies
2. **Tenant Isolation** (20250121*): `20250121000000_add_tenant_isolation_to_base_rls_policies.sql`
3. **Accessibility Schema** (20250122*): `20250122000000_fix_accessibility_schema_consistency.sql`
4. **Security Hardening** (20250122*): `20250122000001_fix_all_security_vulnerabilities.sql`

**Apply ALL migrations in chronological order** - there are 182 migration files total.

---

## Critical Constraints

### Profiles Table

- `id` MUST be PRIMARY KEY and reference `auth.users(id) ON DELETE CASCADE`
- `tenant_id` MUST be NOT NULL and reference `tenants(id) ON DELETE CASCADE`
- `email` MUST be NOT NULL

### User Roles Table

- `user_id` MUST be NOT NULL and reference `profiles(id) ON DELETE CASCADE`
- `tenant_id` MUST be NOT NULL and reference `tenants(id) ON DELETE CASCADE`
- `role` MUST be NOT NULL and be of type `app_role`
- Unique constraint: `UNIQUE(user_id, tenant_id, school_id, role, COALESCE(department_id, '00000000-0000-0000-0000-000000000000'::uuid))`

### Tenants Table

- `organization_id` MUST be NOT NULL and reference `organizations(id) ON DELETE CASCADE`
- `name` MUST be NOT NULL

### Schools Table

- `tenant_id` MUST be NOT NULL and reference `tenants(id) ON DELETE CASCADE`
- `name` MUST be NOT NULL

### Tenant Subscription Table

- `tenant_id` MUST be UNIQUE (one subscription per tenant)
- `tenant_id` MUST reference `tenants(id) ON DELETE CASCADE`

---

## Indexes

Performance indexes for critical queries:

```sql
-- Profiles
CREATE INDEX idx_profiles_tenant ON public.profiles(tenant_id);
CREATE INDEX idx_profiles_school ON public.profiles(school_id);

-- User Roles
CREATE INDEX idx_user_roles_user_id ON public.user_roles(user_id);
CREATE INDEX idx_user_roles_tenant_id ON public.user_roles(tenant_id);
CREATE INDEX idx_user_roles_school_id ON public.user_roles(school_id);

-- Students
CREATE INDEX idx_students_profile ON public.students(profile_id);
CREATE INDEX idx_students_admission ON public.students(admission_number);
CREATE INDEX idx_students_status ON public.students(status);

-- Grades
CREATE INDEX idx_grades_assessment ON public.grades(assessment_id);
CREATE INDEX idx_grades_student ON public.grades(student_id);

-- Invoices
CREATE INDEX idx_invoices_student ON public.invoices(student_id);

-- Payments
CREATE INDEX idx_payments_invoice ON public.payments(invoice_id);
CREATE INDEX idx_payments_status ON public.payments(status);

-- Audit Logs
CREATE INDEX idx_audit_logs_tenant_created ON public.audit_logs(tenant_id, created_at DESC);
CREATE INDEX idx_audit_logs_user ON public.audit_logs(user_id, created_at DESC);
CREATE INDEX idx_audit_logs_action ON public.audit_logs(action);
CREATE INDEX idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);
```

See `supabase/migrations/20251107120000_performance_indexes.sql` for complete index definitions.

---

## Sequences

### receipt_number_seq

Sequence for generating unique receipt numbers:

```sql
CREATE SEQUENCE public.receipt_number_seq
  START WITH 1
  INCREMENT BY 1
  NO MINVALUE
  NO MAXVALUE
  CACHE 1;
```

---

## Important Notes

1. **RLS is CRITICAL:** All tables have RLS enabled - this is required for multi-tenant security
2. **Never reference auth.users directly:** Always use `profiles` table - `profiles.id` references `auth.users(id)`
3. **Tenant Isolation:** All tenant-scoped tables MUST include `tenant_id` column
4. **Function Search Paths:** All `SECURITY DEFINER` functions MUST have `SET search_path = ''` to prevent SQL injection
5. **Timestamps:** Always use `TIMESTAMPTZ` (never `TIMESTAMP` without time zone)
6. **UUIDs:** All primary keys use UUID with `gen_random_uuid()` as default
7. **Updated_at Triggers:** Many tables have `updated_at` columns maintained by `update_updated_at_column()` trigger
8. **Accessibility Column:** `user_accessibility_preferences.reduce_motion` (not `reduced_motion`)

---

## Verification Checklist

After applying all migrations, verify:

- [ ] All enums created
- [ ] All 146+ tables created
- [ ] RLS enabled on all tables
- [ ] RLS policies created for all tables
- [ ] All functions created with `SET search_path = ''` for SECURITY DEFINER functions
- [ ] All indexes created
- [ ] Sequences created
- [ ] Foreign key constraints in place
- [ ] Unique constraints in place
- [ ] Check constraints in place
- [ ] `profiles.id` references `auth.users(id) ON DELETE CASCADE`
- [ ] `user_roles.tenant_id` is NOT NULL
- [ ] `user_accessibility_preferences.reduce_motion` column exists (not `reduced_motion`)

---

## Support

For complete table definitions, see:
- `src/integrations/supabase/types.ts` - Generated TypeScript types (complete schema reference)
- `database_schema.json` - JSON schema reference
- `supabase/migrations/` - All migration files (apply in chronological order)

---

**Document Version:** 1.0  
**Last Updated:** January 22, 2025  
**Status:** Production Ready

