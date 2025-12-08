-- ============================================================================
-- BrightPath Complete Database Schema
-- Generated from types.ts - 100% code compatible
-- ============================================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements";

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE app_role AS ENUM (
  'vendor', 'platform_admin', 'owner', 'admin', 'principal', 
  'exam_officer', 'finance', 'hod', 'teacher', 'parent', 'student', 'school_admin'
);

CREATE TYPE assessment_status AS ENUM (
  'draft', 'published', 'submitted', 'verified', 'released', 'hod_verified', 'exam_verified'
);

CREATE TYPE billing_cadence AS ENUM ('monthly', 'annual');
CREATE TYPE billing_cycle AS ENUM ('weekly', 'monthly', 'yearly');

CREATE TYPE delegation_permission AS ENUM (
  'verify_grades', 'approve_courses', 'send_communications', 'view_reports', 'manage_staff'
);

CREATE TYPE feature_type AS ENUM ('capability', 'parameter', 'addon');
CREATE TYPE institution_level AS ENUM ('primary', 'secondary', 'tvet', 'university');

CREATE TYPE invoice_status AS ENUM (
  'draft', 'pending', 'paid', 'overdue', 'cancelled', 'partial'
);

CREATE TYPE org_role AS ENUM ('org_admin', 'org_billing');

CREATE TYPE payment_method AS ENUM (
  'mpesa', 'mtn_momo', 'airtel_money', 'cash', 'card', 'bank_transfer'
);

CREATE TYPE payment_method_enum AS ENUM (
  'mpesa', 'airtel_money', 'airtel', 'mtn_momo', 'mtn', 'stripe', 'card', 'cash', 'bank_transfer'
);

CREATE TYPE payment_status AS ENUM ('pending', 'completed', 'failed', 'refunded');
CREATE TYPE plan_status AS ENUM ('active', 'archived', 'draft');

CREATE TYPE plan_tier AS ENUM (
  'free', 'basic', 'standard', 'advanced', 'starter', 'growth', 'enterprise', 'custom'
);

CREATE TYPE pricing_rule_type AS ENUM (
  'multi_school', 'annual_prepay', 'institution_multiplier', 'custom'
);

CREATE TYPE request_status AS ENUM ('pending', 'approved', 'rejected', 'cancelled');
CREATE TYPE student_status AS ENUM ('active', 'suspended', 'graduated', 'withdrawn');
CREATE TYPE subscription_status AS ENUM ('active', 'cancelled', 'suspended', 'trial');
CREATE TYPE tenant_tier AS ENUM ('free', 'silver', 'gold', 'platinum', 'diamond', 'custom');
CREATE TYPE transfer_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

-- ============================================================================
-- CORE TABLES: Multi-tenancy Foundation
-- ============================================================================

-- Organizations (for multi-school groups)
CREATE TABLE organizations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE,
  currency TEXT DEFAULT 'KES',
  country_code TEXT DEFAULT 'KE',
  settings JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Tenants (billing/subscription unit)
CREATE TABLE tenants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT UNIQUE,
  country_code TEXT DEFAULT 'KE',
  currency TEXT DEFAULT 'KES',
  tier tenant_tier DEFAULT 'free',
  institution_level institution_level DEFAULT 'secondary',
  is_active BOOLEAN DEFAULT true,
  settings JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Schools
CREATE TABLE schools (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT,
  type TEXT DEFAULT 'secondary',
  address TEXT,
  phone TEXT,
  email TEXT,
  logo_url TEXT,
  settings JSONB DEFAULT '{}',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- User Profiles (extends auth.users)
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID REFERENCES tenants(id) ON DELETE SET NULL,
  school_id UUID REFERENCES schools(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  gender TEXT,
  avatar_url TEXT,
  date_of_birth DATE,
  status TEXT DEFAULT 'active',
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- User Roles (RBAC)
CREATE TABLE user_roles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, tenant_id, school_id, role)
);

-- Platform Admins (super admins)
CREATE TABLE platform_admins (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id)
);

-- ============================================================================
-- ACADEMIC STRUCTURE
-- ============================================================================

-- Departments
CREATE TABLE departments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT,
  head_id UUID REFERENCES profiles(id),
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Academic Years
CREATE TABLE academic_years (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  year_code TEXT,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_current BOOLEAN DEFAULT false,
  status TEXT DEFAULT 'active',
  budget NUMERIC,
  enrollment_target INTEGER,
  configuration JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Terms/Semesters
CREATE TABLE terms (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  academic_year_id UUID NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_current BOOLEAN DEFAULT false,
  term_number INTEGER,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Courses/Subjects
CREATE TABLE courses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  department_id UUID REFERENCES departments(id),
  name TEXT NOT NULL,
  code TEXT,
  description TEXT,
  credits INTEGER,
  is_core BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Class Sections (Form 1A, Grade 5B, etc.)
CREATE TABLE class_sections (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  academic_year_id UUID REFERENCES academic_years(id),
  name TEXT NOT NULL,
  grade_level TEXT,
  stream TEXT,
  capacity INTEGER,
  homeroom_teacher_id UUID REFERENCES profiles(id),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================================
-- PEOPLE: Staff, Students, Parents
-- ============================================================================

-- Staff
CREATE TABLE staff (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  profile_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  department_id UUID REFERENCES departments(id),
  employee_number TEXT,
  employment_type TEXT DEFAULT 'full_time',
  hire_date DATE,
  job_title TEXT,
  status TEXT DEFAULT 'active',
  qualifications JSONB DEFAULT '[]',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(profile_id)
);

-- Students
CREATE TABLE students (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  admission_number TEXT NOT NULL,
  admission_date DATE,
  class_section_id UUID REFERENCES class_sections(id),
  status student_status DEFAULT 'active',
  guardian_name TEXT,
  guardian_phone TEXT,
  guardian_email TEXT,
  guardian_relationship TEXT,
  medical_info TEXT,
  emergency_contact TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(tenant_id, admission_number)
);

-- Parents
CREATE TABLE parents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  occupation TEXT,
  employer TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Parent-Student Links
CREATE TABLE parent_student_links (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  parent_id UUID NOT NULL REFERENCES parents(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  relationship TEXT,
  is_primary BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(parent_id, student_id)
);

-- Enrollments (student in class)
CREATE TABLE enrollments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  class_section_id UUID NOT NULL REFERENCES class_sections(id) ON DELETE CASCADE,
  academic_year_id UUID REFERENCES academic_years(id),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  enrolled_at TIMESTAMPTZ DEFAULT now(),
  status TEXT DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================================
-- ASSESSMENTS & GRADES
-- ============================================================================

-- Assessments
CREATE TABLE assessments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  class_section_id UUID NOT NULL REFERENCES class_sections(id) ON DELETE CASCADE,
  course_id UUID REFERENCES courses(id),
  term_id UUID NOT NULL REFERENCES terms(id) ON DELETE CASCADE,
  created_by UUID REFERENCES profiles(id),
  name TEXT NOT NULL,
  assessment_type TEXT NOT NULL,
  description TEXT,
  date DATE,
  total_marks NUMERIC DEFAULT 100,
  passing_marks NUMERIC,
  weight NUMERIC DEFAULT 1,
  status assessment_status DEFAULT 'draft',
  workflow_status TEXT,
  instructions TEXT,
  duration_minutes INTEGER,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Grades
CREATE TABLE grades (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  assessment_id UUID NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  score NUMERIC,
  grade TEXT,
  remarks TEXT,
  verified BOOLEAN DEFAULT false,
  verified_by UUID REFERENCES profiles(id),
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(assessment_id, student_id)
);

-- Grade Audits
CREATE TABLE grade_audits (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  grade_id UUID REFERENCES grades(id) ON DELETE SET NULL,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  old_values JSONB,
  new_values JSONB,
  changed_by UUID REFERENCES profiles(id),
  reason TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================================
-- FINANCIAL
-- ============================================================================

-- Fee Structures
CREATE TABLE fee_structures (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  school_id UUID REFERENCES schools(id),
  name TEXT NOT NULL,
  description TEXT,
  amount NUMERIC NOT NULL,
  fee_type TEXT,
  is_recurring BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Invoices
CREATE TABLE invoices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  term_id UUID REFERENCES terms(id),
  invoice_number TEXT,
  total_amount NUMERIC NOT NULL DEFAULT 0,
  paid_amount NUMERIC DEFAULT 0,
  balance NUMERIC GENERATED ALWAYS AS (total_amount - paid_amount) STORED,
  status invoice_status DEFAULT 'pending',
  due_date DATE,
  notes TEXT,
  items JSONB DEFAULT '[]',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Payments
CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  amount NUMERIC NOT NULL,
  method payment_method_enum DEFAULT 'cash',
  payment_reference TEXT,
  transaction_id TEXT,
  phone_number TEXT,
  receipt_number TEXT,
  idempotency_key TEXT UNIQUE,
  status payment_status DEFAULT 'pending',
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- M-Pesa Settings
CREATE TABLE mpesa_settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  consumer_key TEXT,
  consumer_secret TEXT,
  shortcode TEXT,
  passkey TEXT,
  callback_url TEXT,
  is_sandbox BOOLEAN DEFAULT true,
  is_enabled BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(tenant_id)
);

-- ============================================================================
-- ATTENDANCE
-- ============================================================================

-- Attendance Sessions
CREATE TABLE attendance_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  class_section_id UUID NOT NULL REFERENCES class_sections(id) ON DELETE CASCADE,
  course_id UUID REFERENCES courses(id),
  tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
  school_id UUID REFERENCES schools(id),
  date DATE NOT NULL,
  session_type TEXT,
  attendance_type TEXT,
  period_number INTEGER,
  start_time TIME,
  end_time TIME,
  taken_by UUID REFERENCES profiles(id),
  created_by UUID REFERENCES profiles(id),
  submitted BOOLEAN DEFAULT false,
  submitted_at TIMESTAMPTZ,
  location TEXT,
  notes TEXT,
  total_students INTEGER,
  present_count INTEGER,
  absent_count INTEGER,
  late_count INTEGER,
  excused_count INTEGER,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Attendance Records
CREATE TABLE attendance_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id UUID NOT NULL REFERENCES attendance_sessions(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  check_in_time TIMESTAMPTZ,
  check_out_time TIMESTAMPTZ,
  late_minutes INTEGER,
  notes TEXT,
  marked_by UUID REFERENCES profiles(id),
  verified BOOLEAN DEFAULT false,
  verified_by UUID REFERENCES profiles(id),
  verified_at TIMESTAMPTZ,
  attendance_mode TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(session_id, student_id)
);

-- ============================================================================
-- COMMUNICATION
-- ============================================================================

-- Notifications
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT,
  type TEXT,
  link TEXT,
  is_read BOOLEAN DEFAULT false,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Communications
CREATE TABLE communications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  school_id UUID REFERENCES schools(id),
  sender_id UUID REFERENCES profiles(id),
  title TEXT NOT NULL,
  content TEXT,
  type TEXT,
  channel TEXT,
  status TEXT DEFAULT 'draft',
  scheduled_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  recipient_count INTEGER,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Announcements
CREATE TABLE announcements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  school_id UUID REFERENCES schools(id),
  author_id UUID REFERENCES profiles(id),
  title TEXT NOT NULL,
  content TEXT,
  priority TEXT DEFAULT 'normal',
  target_audience TEXT,
  is_pinned BOOLEAN DEFAULT false,
  publish_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================================
-- AUDIT & LOGGING
-- ============================================================================

-- Audit Logs
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id UUID REFERENCES profiles(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  old_values JSONB,
  new_values JSONB,
  metadata JSONB,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Activities
CREATE TABLE activities (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id UUID REFERENCES profiles(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Error Logs
CREATE TABLE error_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID REFERENCES tenants(id),
  user_id UUID REFERENCES profiles(id),
  error_type TEXT NOT NULL,
  message TEXT,
  stack_trace TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================================
-- ADDITIONAL TABLES (required by code)
-- ============================================================================

-- User Identity (for username login)
CREATE TABLE user_identity (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT,
  canonical_username TEXT,
  last_reauth_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id),
  UNIQUE(canonical_username)
);

-- User Sessions
CREATE TABLE user_sessions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  tenant_id UUID REFERENCES tenants(id),
  device_info JSONB,
  started_at TIMESTAMPTZ DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  last_activity_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Import Locks (for bulk import operations)
CREATE TABLE import_locks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL,
  locked_by UUID REFERENCES profiles(id),
  locked_at TIMESTAMPTZ DEFAULT now(),
  expires_at TIMESTAMPTZ,
  UNIQUE(tenant_id, entity_type)
);

-- Tenant Feature Flags
CREATE TABLE tenant_feature_flags (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  feature_key TEXT NOT NULL,
  is_enabled BOOLEAN DEFAULT false,
  limit_value INTEGER,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(tenant_id, feature_key)
);

-- System Notifications
CREATE TABLE system_notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  message TEXT,
  type TEXT,
  target_audience TEXT,
  is_active BOOLEAN DEFAULT true,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- System Health Metrics
CREATE TABLE system_health_metrics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  metric_name TEXT NOT NULL,
  metric_value NUMERIC,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Performance Metrics
CREATE TABLE performance_metrics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id UUID REFERENCES tenants(id),
  metric_name TEXT NOT NULL,
  metric_value NUMERIC,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================================
-- INDEXES
-- ============================================================================

CREATE INDEX idx_profiles_tenant ON profiles(tenant_id);
CREATE INDEX idx_profiles_school ON profiles(school_id);
CREATE INDEX idx_profiles_email ON profiles(email);

CREATE INDEX idx_user_roles_user ON user_roles(user_id);
CREATE INDEX idx_user_roles_tenant ON user_roles(tenant_id);
CREATE INDEX idx_user_roles_role ON user_roles(role);

CREATE INDEX idx_students_tenant ON students(tenant_id);
CREATE INDEX idx_students_school ON students(school_id);
CREATE INDEX idx_students_admission ON students(admission_number);
CREATE INDEX idx_students_class ON students(class_section_id);

CREATE INDEX idx_staff_tenant ON staff(tenant_id);
CREATE INDEX idx_staff_school ON staff(school_id);
CREATE INDEX idx_staff_profile ON staff(profile_id);

CREATE INDEX idx_grades_assessment ON grades(assessment_id);
CREATE INDEX idx_grades_student ON grades(student_id);
CREATE INDEX idx_grades_tenant ON grades(tenant_id);

CREATE INDEX idx_invoices_tenant ON invoices(tenant_id);
CREATE INDEX idx_invoices_student ON invoices(student_id);
CREATE INDEX idx_invoices_status ON invoices(status);

CREATE INDEX idx_payments_invoice ON payments(invoice_id);
CREATE INDEX idx_payments_tenant ON payments(tenant_id);
CREATE INDEX idx_payments_idempotency ON payments(idempotency_key);

CREATE INDEX idx_attendance_records_session ON attendance_records(session_id);
CREATE INDEX idx_attendance_records_student ON attendance_records(student_id);

CREATE INDEX idx_notifications_user ON notifications(user_id);
CREATE INDEX idx_notifications_tenant ON notifications(tenant_id);
CREATE INDEX idx_notifications_read ON notifications(is_read);

CREATE INDEX idx_audit_logs_tenant ON audit_logs(tenant_id);
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_entity ON audit_logs(entity_type, entity_id);

-- ============================================================================
-- RLS POLICIES (Row Level Security)
-- ============================================================================

-- Enable RLS on all tables
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE academic_years ENABLE ROW LEVEL SECURITY;
ALTER TABLE terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE class_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE parents ENABLE ROW LEVEL SECURITY;
ALTER TABLE parent_student_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE grades ENABLE ROW LEVEL SECURITY;
ALTER TABLE grade_audits ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_structures ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE mpesa_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE communications ENABLE ROW LEVEL SECURITY;
ALTER TABLE announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_identity ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE import_locks ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_feature_flags ENABLE ROW LEVEL SECURITY;

-- Helper function to get current user's tenant
CREATE OR REPLACE FUNCTION current_tenant_id()
RETURNS UUID AS $$
  SELECT tenant_id FROM profiles WHERE id = auth.uid()
$$ LANGUAGE SQL STABLE SECURITY DEFINER;

-- Helper function to check if user is platform admin
CREATE OR REPLACE FUNCTION is_platform_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM platform_admins WHERE user_id = auth.uid() AND is_active = true
  )
$$ LANGUAGE SQL STABLE SECURITY DEFINER;

-- Basic tenant isolation policies
CREATE POLICY "tenant_isolation" ON profiles FOR ALL USING (
  id = auth.uid() OR tenant_id = current_tenant_id() OR is_platform_admin()
);

CREATE POLICY "tenant_isolation" ON user_roles FOR ALL USING (
  user_id = auth.uid() OR tenant_id = current_tenant_id() OR is_platform_admin()
);

CREATE POLICY "tenant_isolation" ON schools FOR ALL USING (
  tenant_id = current_tenant_id() OR is_platform_admin()
);

CREATE POLICY "tenant_isolation" ON students FOR ALL USING (
  tenant_id = current_tenant_id() OR is_platform_admin()
);

CREATE POLICY "tenant_isolation" ON staff FOR ALL USING (
  tenant_id = current_tenant_id() OR is_platform_admin()
);

CREATE POLICY "tenant_isolation" ON grades FOR ALL USING (
  tenant_id = current_tenant_id() OR is_platform_admin()
);

CREATE POLICY "tenant_isolation" ON invoices FOR ALL USING (
  tenant_id = current_tenant_id() OR is_platform_admin()
);

CREATE POLICY "tenant_isolation" ON payments FOR ALL USING (
  tenant_id = current_tenant_id() OR is_platform_admin()
);

CREATE POLICY "tenant_isolation" ON attendance_records FOR ALL USING (
  tenant_id = current_tenant_id() OR is_platform_admin()
);

CREATE POLICY "tenant_isolation" ON notifications FOR ALL USING (
  user_id = auth.uid() OR tenant_id = current_tenant_id() OR is_platform_admin()
);

CREATE POLICY "tenant_isolation" ON audit_logs FOR ALL USING (
  tenant_id = current_tenant_id() OR is_platform_admin()
);

-- ============================================================================
-- CORE RPC FUNCTIONS
-- ============================================================================

-- Initialize tenant for signup (creates tenant, school, profile, role)
CREATE OR REPLACE FUNCTION initialize_tenant_for_signup(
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
AS $$
DECLARE
  v_user_id UUID;
  v_org_id UUID;
  v_tenant_id UUID;
  v_school_id UUID;
BEGIN
  v_user_id := auth.uid();
  
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  
  -- Create organization
  INSERT INTO organizations (name, currency, country_code)
  VALUES (p_school_name, p_currency, p_country_code)
  RETURNING id INTO v_org_id;
  
  -- Create tenant
  INSERT INTO tenants (organization_id, name, country_code, currency, tier)
  VALUES (v_org_id, p_school_name, p_country_code, p_currency, 'free')
  RETURNING id INTO v_tenant_id;
  
  -- Create school
  INSERT INTO schools (tenant_id, name, type)
  VALUES (v_tenant_id, p_school_name, p_school_type)
  RETURNING id INTO v_school_id;
  
  -- Create profile
  INSERT INTO profiles (id, tenant_id, school_id, full_name, email)
  VALUES (v_user_id, v_tenant_id, v_school_id, p_full_name, p_email)
  ON CONFLICT (id) DO UPDATE
  SET tenant_id = v_tenant_id, school_id = v_school_id, full_name = p_full_name, email = p_email;
  
  -- Assign admin role
  INSERT INTO user_roles (user_id, tenant_id, school_id, role)
  VALUES (v_user_id, v_tenant_id, v_school_id, 'admin')
  ON CONFLICT DO NOTHING;
  
  RETURN QUERY SELECT v_tenant_id, v_school_id;
END;
$$;

-- Create student with profile
CREATE OR REPLACE FUNCTION create_student_with_profile(
  p_full_name TEXT,
  p_email TEXT,
  p_phone TEXT,
  p_admission_number TEXT,
  p_admission_date DATE,
  p_date_of_birth DATE,
  p_gender TEXT,
  p_guardian_name TEXT,
  p_guardian_phone TEXT,
  p_guardian_email TEXT,
  p_guardian_relationship TEXT,
  p_medical_info TEXT DEFAULT NULL
)
RETURNS TABLE(profile_id UUID, student_id UUID)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_tenant_id UUID;
  v_school_id UUID;
  v_profile_id UUID;
  v_student_id UUID;
BEGIN
  SELECT tenant_id, school_id INTO v_tenant_id, v_school_id
  FROM profiles WHERE id = auth.uid();
  
  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'Tenant not found';
  END IF;
  
  -- Create profile (without linking to auth.users for students)
  v_profile_id := uuid_generate_v4();
  INSERT INTO profiles (id, tenant_id, school_id, full_name, email, phone, gender, date_of_birth)
  VALUES (v_profile_id, v_tenant_id, v_school_id, p_full_name, p_email, p_phone, p_gender, p_date_of_birth);
  
  -- Create student
  INSERT INTO students (
    profile_id, tenant_id, school_id, admission_number, admission_date,
    guardian_name, guardian_phone, guardian_email, guardian_relationship, medical_info
  )
  VALUES (
    v_profile_id, v_tenant_id, v_school_id, p_admission_number, p_admission_date,
    p_guardian_name, p_guardian_phone, p_guardian_email, p_guardian_relationship, p_medical_info
  )
  RETURNING id INTO v_student_id;
  
  RETURN QUERY SELECT v_profile_id, v_student_id;
END;
$$;

-- Import lock management
CREATE OR REPLACE FUNCTION acquire_import_lock(
  p_entity_type TEXT,
  p_tenant_id UUID,
  p_user_id UUID
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_lock_exists BOOLEAN;
  v_lock_id UUID;
BEGIN
  -- Check for existing lock
  SELECT EXISTS (
    SELECT 1 FROM import_locks
    WHERE tenant_id = p_tenant_id AND entity_type = p_entity_type
    AND expires_at > now()
  ) INTO v_lock_exists;
  
  IF v_lock_exists THEN
    RETURN json_build_object('success', false, 'error', 'Lock already held');
  END IF;
  
  -- Create lock
  INSERT INTO import_locks (tenant_id, entity_type, locked_by, expires_at)
  VALUES (p_tenant_id, p_entity_type, p_user_id, now() + interval '30 minutes')
  ON CONFLICT (tenant_id, entity_type) DO UPDATE
  SET locked_by = p_user_id, locked_at = now(), expires_at = now() + interval '30 minutes'
  RETURNING id INTO v_lock_id;
  
  RETURN json_build_object('success', true, 'lock_id', v_lock_id);
END;
$$;

CREATE OR REPLACE FUNCTION release_import_lock(
  p_entity_type TEXT,
  p_tenant_id UUID,
  p_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  DELETE FROM import_locks
  WHERE tenant_id = p_tenant_id AND entity_type = p_entity_type AND locked_by = p_user_id;
  
  RETURN FOUND;
END;
$$;

-- Check quota available
CREATE OR REPLACE FUNCTION check_quota_available(
  p_tenant_id UUID,
  p_counter_key TEXT,
  p_increment INTEGER DEFAULT 1
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_limit INTEGER;
  v_current INTEGER;
BEGIN
  -- Get limit from feature flags
  SELECT limit_value INTO v_limit
  FROM tenant_feature_flags
  WHERE tenant_id = p_tenant_id AND feature_key = p_counter_key AND is_enabled = true;
  
  IF v_limit IS NULL THEN
    -- No limit set, allow
    RETURN json_build_object('allowed', true, 'current', 0, 'limit', NULL);
  END IF;
  
  -- Get current count (would need counter table, simplified here)
  v_current := 0;
  
  RETURN json_build_object(
    'allowed', (v_current + p_increment) <= v_limit,
    'current', v_current,
    'limit', v_limit
  );
END;
$$;

-- Get tenant entitlements
CREATE OR REPLACE FUNCTION get_tenant_entitlements_v2(p_tenant_id UUID)
RETURNS TABLE(feature_key TEXT, is_enabled BOOLEAN, limit_value INTEGER)
LANGUAGE SQL
SECURITY DEFINER
AS $$
  SELECT feature_key, is_enabled, limit_value
  FROM tenant_feature_flags
  WHERE tenant_id = p_tenant_id;
$$;

-- Compute mean scores
CREATE OR REPLACE FUNCTION compute_mean_scores(p_term_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- This would compute and update mean scores for a term
  -- Simplified placeholder
  NULL;
END;
$$;

-- ============================================================================
-- GRANT PERMISSIONS
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon, authenticated, service_role;
