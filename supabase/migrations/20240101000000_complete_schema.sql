-- Complete Database Schema Migration
-- Generated from src/integrations/supabase/types.ts
-- Total Tables: 206
-- Total Enums: 20
-- Generated: 2025-11-30T11:14:22.849Z
--
-- IMPORTANT: This migration includes ALL tables, enums, and basic structure.
-- RLS policies, indexes, and functions need to be added separately.
-- Run: supabase db reset (or supabase migration up) to apply.

-- ============================================================================
-- EXTENSIONS
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE app_role AS ENUM ('vendor', 'platform_admin', 'owner', 'admin', 'principal', 'exam_officer', 'finance', 'hod', 'teacher', 'parent', 'student', 'school_admin');
CREATE TYPE assessment_status AS ENUM ('draft', 'published', 'submitted', 'verified', 'released', 'hod_verified', 'exam_verified');
CREATE TYPE billing_cadence AS ENUM ('monthly', 'annual');
CREATE TYPE billing_cycle AS ENUM ('weekly', 'monthly', 'yearly');
CREATE TYPE delegation_permission AS ENUM ('verify_grades', 'approve_courses', 'send_communications', 'view_reports', 'manage_staff');
CREATE TYPE feature_type AS ENUM ('capability', 'parameter', 'addon');
CREATE TYPE institution_level AS ENUM ('primary', 'secondary', 'tvet', 'university');
CREATE TYPE invoice_status AS ENUM ('draft', 'pending', 'paid', 'overdue', 'cancelled', 'partial');
CREATE TYPE org_role AS ENUM ('org_admin', 'org_billing');
CREATE TYPE payment_method AS ENUM ('mpesa', 'mtn_momo', 'airtel_money', 'cash', 'card', 'bank_transfer');
CREATE TYPE payment_method_enum AS ENUM ('mpesa', 'airtel_money', 'airtel', 'mtn_momo', 'mtn', 'stripe', 'card', 'cash', 'bank_transfer');
CREATE TYPE payment_status AS ENUM ('pending', 'completed', 'failed', 'refunded');
CREATE TYPE plan_status AS ENUM ('active', 'archived', 'draft');
CREATE TYPE plan_tier AS ENUM ('free', 'basic', 'standard', 'advanced', 'starter', 'growth', 'enterprise', 'custom');
CREATE TYPE pricing_rule_type AS ENUM ('multi_school', 'annual_prepay', 'institution_multiplier', 'custom');
CREATE TYPE request_status AS ENUM ('pending', 'approved', 'rejected', 'cancelled');
CREATE TYPE student_status AS ENUM ('active', 'suspended', 'graduated', 'withdrawn');
CREATE TYPE subscription_status AS ENUM ('active', 'cancelled', 'suspended', 'trial');
CREATE TYPE tenant_tier AS ENUM ('free', 'silver', 'gold', 'platinum', 'diamond', 'custom');
CREATE TYPE transfer_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

-- ============================================================================
-- FUNCTIONS (Must be defined before triggers that use them)
-- ============================================================================

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- TABLES
-- ============================================================================


-- Core tables (must be created first due to foreign key dependencies)
-- Table: tenants
CREATE TABLE tenants (
  country_code TEXT, country_preset_id UUID, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  currency TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  institution_level TEXT,
  name TEXT NOT NULL, organization_id UUID, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;

-- Table: organizations
CREATE TABLE organizations (
  country_code TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  currency TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;

-- Table: schools
CREATE TABLE schools (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), tenant_id UUID NOT NULL,
  name TEXT NOT NULL,
  level institution_level,
  code TEXT,
  motto TEXT,
  type TEXT,
  website TEXT,
  address TEXT,
  phone TEXT,
  email TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE schools ENABLE ROW LEVEL SECURITY;

-- Table: profiles
CREATE TABLE profiles (
  id UUID PRIMARY KEY, tenant_id UUID, school_id UUID,
  full_name TEXT,
  email TEXT,
  phone TEXT,
  avatar_url TEXT,
  gender TEXT,
  date_of_birth DATE,
  metadata JSONB,
  must_change_password BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Table: user_roles
CREATE TABLE user_roles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL,
  role app_role NOT NULL,
  tenant_id UUID,
  school_id UUID,
  department_id UUID,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  CONSTRAINT user_roles_user_tenant_school_role_unique UNIQUE(user_id, tenant_id, school_id, role)
);

ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;

-- Other tables

-- Table: academic_years
CREATE TABLE academic_years (
  actual_enrollment NUMERIC,
  actual_expenses NUMERIC,
  actual_revenue NUMERIC,
  budget NUMERIC,
  configuration JSONB, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  description TEXT, end_date DATE NOT NULL,
  enrollment_target NUMERIC, graduation_date DATE,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_current BOOLEAN,
  name TEXT NOT NULL, school_id UUID NOT NULL, start_date DATE NOT NULL,
  status TEXT, tenant_id UUID NOT NULL,
  year_code TEXT
);

ALTER TABLE academic_years ENABLE ROW LEVEL SECURITY;




-- Table: accessibility_preferences
CREATE TABLE accessibility_preferences (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL UNIQUE,
  dark_mode_style TEXT,
  focus_indicators BOOLEAN,
  high_contrast BOOLEAN,
  keyboard_navigation BOOLEAN,
  large_text BOOLEAN,
  reduce_motion BOOLEAN,
  screen_reader_mode BOOLEAN,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE accessibility_preferences ENABLE ROW LEVEL SECURITY;

-- Table: activities
CREATE TABLE activities (
  action TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  entity_id TEXT,
  entity_type TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  metadata JSONB, tenant_id UUID NOT NULL, user_id UUID
);

ALTER TABLE activities ENABLE ROW LEVEL SECURITY;

-- Table: addon_catalog
CREATE TABLE addon_catalog ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  description TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  key TEXT NOT NULL,
  name TEXT NOT NULL,
  price NUMERIC NOT NULL,
  unit TEXT
);

ALTER TABLE addon_catalog ENABLE ROW LEVEL SECURITY;

-- Table: admission_counters
CREATE TABLE admission_counters (
  format_id TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  last_number NUMERIC,
  level TEXT,
  year NUMERIC NOT NULL
);

ALTER TABLE admission_counters ENABLE ROW LEVEL SECURITY;

-- Table: admission_number_formats
CREATE TABLE admission_number_formats (
  counter_current NUMERIC,
  counter_start NUMERIC, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  format_pattern TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  level_prefix JSONB, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE admission_number_formats ENABLE ROW LEVEL SECURITY;

-- Table: analytics_events
CREATE TABLE analytics_events (
  correlation_id TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  event_name TEXT NOT NULL,
  event_properties JSONB,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  session_id TEXT, tenant_id UUID, user_id UUID
);

ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;

-- Table: api_keys
CREATE TABLE api_keys ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, created_by UUID, expires_at TIMESTAMPTZ,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_active BOOLEAN NOT NULL,
  key_hash TEXT NOT NULL,
  key_prefix TEXT NOT NULL,
  last_used_at TEXT,
  name TEXT NOT NULL,
  permissions JSONB NOT NULL,
  rate_limit NUMERIC, tenant_id UUID NOT NULL
);

ALTER TABLE api_keys ENABLE ROW LEVEL SECURITY;

-- Table: assessment_coverage
CREATE TABLE assessment_coverage (
  completed_assessments NUMERIC,
  coverage_percentage NUMERIC, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, department_id UUID NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  planned_assessments NUMERIC,
  subject_code TEXT NOT NULL, tenant_id UUID NOT NULL, term_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE assessment_coverage ENABLE ROW LEVEL SECURITY;

-- Table: assessments
CREATE TABLE assessments (
  assessment_type TEXT NOT NULL,
  class_section_id UUID NOT NULL, course_id UUID, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, created_by UUID, date DATE,
  description TEXT,
  duration_minutes NUMERIC,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  instructions TEXT,
  name TEXT NOT NULL,
  passing_marks NUMERIC,
  status TEXT, term_id UUID NOT NULL,
  total_marks NUMERIC, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  weight NUMERIC,
  workflow_status TEXT
);

ALTER TABLE assessments ENABLE ROW LEVEL SECURITY;

-- Table: attendance_records
CREATE TABLE attendance_records (
  attendance_mode TEXT,
  biometric_id TEXT,
  card_number TEXT, check_in_time TIMESTAMPTZ, check_out_time TIMESTAMPTZ, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  device_info JSONB,
  geolocation TEXT NOT NULL,
  gps_coordinates TEXT NOT NULL,
  health_screening_notes TEXT,
  health_screening_passed BOOLEAN,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ip_address TEXT,
  late_minutes NUMERIC, marked_by UUID,
  notes TEXT,
  photo_url TEXT,
  session_id UUID NOT NULL,
  status TEXT NOT NULL, student_id UUID NOT NULL,
  temperature NUMERIC, tenant_id UUID NOT NULL,
  user_agent TEXT,
  verified BOOLEAN, verified_at TIMESTAMPTZ, verified_by UUID
);

ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;

-- Table: attendance_sessions
CREATE TABLE attendance_sessions (
  absent_count NUMERIC,
  attendance_type TEXT,
  class_section_id UUID NOT NULL, course_id UUID, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, created_by UUID, date DATE NOT NULL,
  end_time TEXT,
  excused_count NUMERIC,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  late_count NUMERIC,
  location TEXT,
  notes TEXT,
  period_number NUMERIC,
  present_count NUMERIC, school_id UUID,
  session_type TEXT,
  start_time TEXT,
  submitted BOOLEAN,
  submitted_at TEXT,
  taken_by TEXT, tenant_id UUID,
  total_students NUMERIC, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE attendance_sessions ENABLE ROW LEVEL SECURITY;

-- Table: audit_logs
CREATE TABLE audit_logs (
  action TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW(),
  entity_id TEXT,
  entity_type TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ip_address TEXT,
  metadata JSONB,
  new_values JSONB,
  old_values JSONB, tenant_id UUID NOT NULL,
  user_agent TEXT, user_id UUID
);

ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Table: automation_workflows
CREATE TABLE automation_workflows (
  actions JSONB NOT NULL,
  conditions JSONB, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, created_by UUID,
  description TEXT,
  execution_count NUMERIC,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_active BOOLEAN NOT NULL,
  last_executed_at TEXT,
  name TEXT NOT NULL, tenant_id UUID NOT NULL,
  trigger_config JSONB NOT NULL,
  trigger_type TEXT NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE automation_workflows ENABLE ROW LEVEL SECURITY;

-- Table: backup_logs
CREATE TABLE backup_logs (
  backup_type TEXT NOT NULL,
  completed_at TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  error_message TEXT,
  file_path TEXT,
  file_size NUMERIC,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  started_at TEXT NOT NULL,
  status TEXT NOT NULL, tenant_id UUID
);

ALTER TABLE backup_logs ENABLE ROW LEVEL SECURITY;

-- Table: bank_accounts
CREATE TABLE bank_accounts (
  account_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  account_type TEXT,
  bank_name TEXT NOT NULL,
  branch TEXT, created_at TIMESTAMPTZ DEFAULT NOW(),
  currency TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_active BOOLEAN,
  is_primary BOOLEAN,
  name TEXT,
  swift_code TEXT, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE bank_accounts ENABLE ROW LEVEL SECURITY;

-- Table: bank_transactions
CREATE TABLE bank_transactions (
  amount NUMERIC NOT NULL,
  balance_after NUMERIC,
  bank_account_id TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  description TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reference_number TEXT, tenant_id UUID NOT NULL,
  transaction_date TEXT NOT NULL,
  transaction_type TEXT NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE bank_transactions ENABLE ROW LEVEL SECURITY;

-- Table: bank_transfers
CREATE TABLE bank_transfers (
  amount NUMERIC NOT NULL,
  bank_account_id TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  currency TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  notes TEXT, payment_id UUID,
  reference_number TEXT NOT NULL,
  status TEXT NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, verified_at TIMESTAMPTZ, verified_by UUID
);

ALTER TABLE bank_transfers ENABLE ROW LEVEL SECURITY;

-- Table: batch_operations
CREATE TABLE batch_operations (
  completed_at TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, created_by UUID,
  entity_type TEXT NOT NULL,
  error_log JSONB,
  failed_records NUMERIC NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  operation_type TEXT NOT NULL,
  parameters JSONB NOT NULL,
  processed_records NUMERIC NOT NULL,
  results JSONB,
  started_at TEXT,
  status TEXT NOT NULL, tenant_id UUID NOT NULL,
  total_records NUMERIC NOT NULL
);

ALTER TABLE batch_operations ENABLE ROW LEVEL SECURITY;

-- Table: billing_history
CREATE TABLE billing_history ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  description TEXT NOT NULL,
  entity_id TEXT,
  entity_type TEXT NOT NULL,
  event_type TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  metadata JSONB, organization_id UUID, tenant_id UUID
);

ALTER TABLE billing_history ENABLE ROW LEVEL SECURITY;

-- Table: broadcast_logs
CREATE TABLE broadcast_logs (
  broadcast_type TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, created_by UUID,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  message_id TEXT NOT NULL,
  message_preview TEXT, organization_id UUID,
  recipient_count NUMERIC NOT NULL,
  rejection_reason TEXT,
  sent_at TEXT,
  status TEXT NOT NULL,
  template_id TEXT, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE broadcast_logs ENABLE ROW LEVEL SECURITY;

-- Table: calendar_event_attendees
CREATE TABLE calendar_event_attendees (
  attendee_type TEXT NOT NULL,
  class_section_id UUID, created_at TIMESTAMPTZ DEFAULT NOW(), department_id UUID,
  event_id TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  status TEXT, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW(), user_id UUID
);

ALTER TABLE calendar_event_attendees ENABLE ROW LEVEL SECURITY;

-- Table: calendar_event_reminders
CREATE TABLE calendar_event_reminders ( created_at TIMESTAMPTZ DEFAULT NOW(),
  event_id TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reminder_sent_at TEXT,
  status TEXT, tenant_id UUID NOT NULL, user_id UUID NOT NULL
);

ALTER TABLE calendar_event_reminders ENABLE ROW LEVEL SECURITY;

-- Table: calendar_events
CREATE TABLE calendar_events (
  all_day BOOLEAN,
  attendee_count NUMERIC,
  cancellation_reason TEXT,
  cancelled BOOLEAN,
  cancelled_at TEXT,
  class_section_id UUID,
  color TEXT,
  country_code TEXT, created_at TIMESTAMPTZ DEFAULT NOW(), created_by UUID,
  description TEXT, end_date DATE NOT NULL,
  event_type TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_public_holiday BOOLEAN,
  is_recurring BOOLEAN,
  location TEXT,
  max_attendees NUMERIC,
  meeting_platform TEXT,
  meeting_url TEXT,
  organizer_id TEXT,
  recurrence_end_date TEXT,
  recurrence_rule TEXT,
  registration_deadline TEXT,
  registration_required BOOLEAN,
  reminder_enabled BOOLEAN,
  reminder_hours_before NUMERIC, start_date DATE NOT NULL,
  sync_to_calendar BOOLEAN, tenant_id UUID NOT NULL,
  timezone TEXT,
  title TEXT NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE calendar_events ENABLE ROW LEVEL SECURITY;

-- Table: certificate_templates
CREATE TABLE certificate_templates ( created_at TIMESTAMPTZ DEFAULT NOW(), created_by UUID,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_default BOOLEAN,
  name TEXT NOT NULL,
  orientation TEXT,
  page_size TEXT,
  template_html TEXT NOT NULL,
  template_type TEXT NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW(),
  variables JSONB
);

ALTER TABLE certificate_templates ENABLE ROW LEVEL SECURITY;

-- Table: class_sections
CREATE TABLE class_sections (
  academic_level TEXT, academic_year_id UUID,
  average_age NUMERIC,
  building TEXT,
  capacity NUMERIC,
  class_teacher_id UUID, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  equipment JSONB,
  floor TEXT,
  gender_ratio JSONB,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  program_id UUID NOT NULL,
  room_number TEXT, school_id UUID,
  section_code TEXT,
  shift TEXT,
  status TEXT,
  stream TEXT,
  subjects_offered TEXT, tenant_id UUID,
  timetable_id TEXT
);

ALTER TABLE class_sections ENABLE ROW LEVEL SECURITY;

-- Table: clubs
CREATE TABLE clubs (
  category TEXT,
  code TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW(),
  current_members NUMERIC,
  description TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  max_members NUMERIC,
  meeting_schedule TEXT,
  name TEXT NOT NULL,
  patron_id UUID, school_id UUID NOT NULL,
  status TEXT, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE clubs ENABLE ROW LEVEL SECURITY;

-- Table: communication_permissions
CREATE TABLE communication_permissions (
  can_send_bulk BOOLEAN,
  can_send_direct BOOLEAN, created_at TIMESTAMPTZ DEFAULT NOW(),  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  recipient_role TEXT,
  requires_approval BOOLEAN,
  scope_restriction TEXT,
  sender_role TEXT, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE communication_permissions ENABLE ROW LEVEL SECURITY;

-- Table: communication_quota_usage
CREATE TABLE communication_quota_usage (
  channel TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW(),  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  overage_count NUMERIC,
  period_end TEXT NOT NULL,
  period_start TEXT NOT NULL,
  period_type TEXT,
  quota_limit NUMERIC, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW(),
  usage_count NUMERIC
);

ALTER TABLE communication_quota_usage ENABLE ROW LEVEL SECURITY;

-- Table: communication_recipients
CREATE TABLE communication_recipients (
  communication_id TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  delivered_at TEXT,
  error_message TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  read_at TEXT, recipient_id UUID NOT NULL,
  status TEXT NOT NULL
);

ALTER TABLE communication_recipients ENABLE ROW LEVEL SECURITY;

-- Table: communication_settings
CREATE TABLE communication_settings (
  allow_class_teacher_to_parents BOOLEAN,
  allow_cross_department_communication BOOLEAN,
  allow_parent_to_parent BOOLEAN,
  allow_parents_to_class_teacher BOOLEAN,
  allow_parents_to_teachers BOOLEAN,
  allow_student_messaging BOOLEAN,
  allow_teacher_to_parents BOOLEAN,
  approval_threshold NUMERIC, created_at TIMESTAMPTZ DEFAULT NOW(),
  email_enabled BOOLEAN,
  enable_email BOOLEAN,
  enable_sms BOOLEAN,
  enable_whatsapp BOOLEAN,
  hod_can_broadcast_department BOOLEAN,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  principal_can_broadcast BOOLEAN,
  push_enabled BOOLEAN,
  require_approval_for_mass_messages BOOLEAN,
  require_principal_approval BOOLEAN,
  sms_enabled BOOLEAN, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE communication_settings ENABLE ROW LEVEL SECURITY;

-- Table: communication_templates
CREATE TABLE communication_templates (
  category TEXT NOT NULL,
  content TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, created_by UUID,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_active BOOLEAN,
  name TEXT NOT NULL, organization_id UUID,
  subject TEXT, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  variables JSONB
);

ALTER TABLE communication_templates ENABLE ROW LEVEL SECURITY;

-- Table: communications
CREATE TABLE communications (
  approval_requested_at TEXT,
  approval_status TEXT,
  approved_at TEXT,
  approved_by TEXT,
  attachment_urls TEXT,
  body TEXT NOT NULL,
  cancellation_reason TEXT,
  cancelled BOOLEAN,
  cancelled_at TEXT,
  cancelled_by TEXT,
  channel TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  delivery_count NUMERIC,
  failed_count NUMERIC,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  last_retry_at TEXT,
  metadata JSONB,
  parent_communication_id TEXT,
  priority TEXT,
  read_count NUMERIC,
  recurrence_pattern TEXT,
  recurring BOOLEAN,
  rejection_reason TEXT,
  retry_count NUMERIC,
  scheduled_at TEXT,
  scheduled_by TEXT,
  scheduled_for TEXT,
  send_immediately BOOLEAN, sender_id UUID,
  sent_at TEXT,
  status TEXT NOT NULL,
  subject TEXT,
  template_id TEXT, tenant_id UUID NOT NULL,
  type TEXT, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE communications ENABLE ROW LEVEL SECURITY;

-- Table: consents
CREATE TABLE consents (
  channel TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  opted_in BOOLEAN NOT NULL,
  opted_in_at TEXT,
  opted_out_at TEXT,
  source TEXT, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, user_id UUID NOT NULL
);

ALTER TABLE consents ENABLE ROW LEVEL SECURITY;

-- Table: contract_overrides
CREATE TABLE contract_overrides ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, created_by UUID, expires_at TIMESTAMPTZ,
  feature_key TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_enabled BOOLEAN,
  override_value NUMERIC,
  reason TEXT, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE contract_overrides ENABLE ROW LEVEL SECURITY;

-- Table: country_calendar_settings
CREATE TABLE country_calendar_settings (
  academic_year_start_month NUMERIC,
  country_code TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW(),  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW(),
  weekend_days NUMERIC,
  work_week_start NUMERIC
);

ALTER TABLE country_calendar_settings ENABLE ROW LEVEL SECURITY;

-- Table: country_presets
CREATE TABLE country_presets ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  currency JSONB NOT NULL,
  education JSONB NOT NULL,
  formats JSONB NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  messaging JSONB NOT NULL,
  name TEXT NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE country_presets ENABLE ROW LEVEL SECURITY;

-- Table: course_materials
CREATE TABLE course_materials (
  category TEXT,
  class_section_id UUID, course_id UUID NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  description TEXT,
  file_name TEXT,
  file_size NUMERIC,
  file_type TEXT,
  file_url TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_published BOOLEAN,
  title TEXT NOT NULL,
  type TEXT NOT NULL,
  uploaded_by TEXT
);

ALTER TABLE course_materials ENABLE ROW LEVEL SECURITY;

-- Table: course_units
CREATE TABLE course_units ( course_id UUID NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  description TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  unit_number NUMERIC NOT NULL
);

ALTER TABLE course_units ENABLE ROW LEVEL SECURITY;

-- Table: courses
CREATE TABLE courses (
  code TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  credits NUMERIC, department_id UUID,
  description TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  program_id UUID, school_id UUID NOT NULL
);

ALTER TABLE courses ENABLE ROW LEVEL SECURITY;

-- Table: department_delegations
CREATE TABLE department_delegations ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  delegated_by TEXT NOT NULL,
  delegated_to TEXT NOT NULL, department_id UUID NOT NULL, expires_at TIMESTAMPTZ,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  permission TEXT NOT NULL
);

ALTER TABLE department_delegations ENABLE ROW LEVEL SECURITY;

-- Table: department_presets
CREATE TABLE department_presets (
  code TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW(),
  description TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  institution_level TEXT NOT NULL,
  name TEXT NOT NULL,
  sort_order NUMERIC,
  tags TEXT,
  type TEXT NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE department_presets ENABLE ROW LEVEL SECURITY;

-- Table: departments
CREATE TABLE departments (
  code TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  description TEXT, hod_id UUID,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL, school_id UUID NOT NULL, tenant_id UUID NOT NULL
);

ALTER TABLE departments ENABLE ROW LEVEL SECURITY;

-- Table: deployments
CREATE TABLE deployments (
  completed_at TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  deployed_by TEXT,
  environment TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  metadata JSONB,
  release_notes TEXT,
  started_at TEXT NOT NULL,
  status TEXT NOT NULL,
  version TEXT NOT NULL
);

ALTER TABLE deployments ENABLE ROW LEVEL SECURITY;

-- Table: email_settings
CREATE TABLE email_settings ( created_at TIMESTAMPTZ DEFAULT NOW(),
  from_email TEXT,
  from_name TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_enabled BOOLEAN,
  provider TEXT,
  smtp_host TEXT,
  smtp_password TEXT,
  smtp_port NUMERIC,
  smtp_username TEXT, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE email_settings ENABLE ROW LEVEL SECURITY;

-- Table: email_whitelist
CREATE TABLE email_whitelist (
  approved_at TEXT,
  approved_by TEXT, created_at TIMESTAMPTZ DEFAULT NOW(),
  email TEXT NOT NULL, expires_at TIMESTAMPTZ,
  first_name TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  last_name TEXT NOT NULL, school_id UUID, tenant_id UUID NOT NULL,
  used BOOLEAN,
  used_at TEXT,
  user_type TEXT NOT NULL
);

ALTER TABLE email_whitelist ENABLE ROW LEVEL SECURITY;

-- Table: enrollment_history
CREATE TABLE enrollment_history (
  class_section_id UUID NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  enrolled_at TEXT NOT NULL,
  exit_reason TEXT,
  exited_at TEXT,
  house TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_repeat BOOLEAN NOT NULL,
  is_transfer BOOLEAN NOT NULL, student_id UUID NOT NULL, tenant_id UUID NOT NULL,
  transfer_from_class_id UUID, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE enrollment_history ENABLE ROW LEVEL SECURITY;

-- Table: enrollments
CREATE TABLE enrollments ( academic_year_id UUID NOT NULL,
  class_section_id UUID NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, enrollment_date DATE NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  status TEXT, student_id UUID NOT NULL
);

ALTER TABLE enrollments ENABLE ROW LEVEL SECURITY;

-- Table: entitlement_denials
CREATE TABLE entitlement_denials ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  denial_reason TEXT NOT NULL,
  feature_key TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  metadata JSONB,
  requested_action TEXT, tenant_id UUID NOT NULL, user_id UUID
);

ALTER TABLE entitlement_denials ENABLE ROW LEVEL SECURITY;

-- Table: error_logs
CREATE TABLE error_logs (
  context JSONB, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  error_type TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  message TEXT NOT NULL,
  resolved BOOLEAN,
  resolved_at TEXT,
  resolved_by TEXT,
  severity TEXT NOT NULL,
  stack_trace TEXT, tenant_id UUID, user_id UUID
);

ALTER TABLE error_logs ENABLE ROW LEVEL SECURITY;

-- Table: exam_papers
CREATE TABLE exam_papers ( assessment_id UUID NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW(), created_by UUID,
  file_path TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  instructions TEXT,
  paper_number TEXT, tenant_id UUID NOT NULL,
  title TEXT NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE exam_papers ENABLE ROW LEVEL SECURITY;

-- Table: expense_categories
CREATE TABLE expense_categories (
  code TEXT, created_at TIMESTAMPTZ DEFAULT NOW(),  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_active BOOLEAN,
  name TEXT NOT NULL,
  parent_category_id TEXT,
  requires_approval BOOLEAN, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE expense_categories ENABLE ROW LEVEL SECURITY;

-- Table: expenses
CREATE TABLE expenses (
  amount NUMERIC NOT NULL,
  approved_at TEXT,
  approved_by TEXT,
  category_id TEXT, created_at TIMESTAMPTZ DEFAULT NOW(), created_by UUID, date DATE NOT NULL,
  description TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  payment_method TEXT,
  receipt_url TEXT, school_id UUID, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;

-- Table: feature_catalog
CREATE TABLE feature_catalog (
  base_price NUMERIC, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  dependencies TEXT,
  description TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  key TEXT NOT NULL,
  name TEXT NOT NULL
);

ALTER TABLE feature_catalog ENABLE ROW LEVEL SECURITY;

-- Table: feature_flags
CREATE TABLE feature_flags ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  description TEXT,
  key TEXT NOT NULL,
  notes TEXT, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, updated_by UUID,
  value JSONB NOT NULL
);

ALTER TABLE feature_flags ENABLE ROW LEVEL SECURITY;

-- Table: feature_levels
CREATE TABLE feature_levels (
  capabilities JSONB, created_at TIMESTAMPTZ DEFAULT NOW(),
  description TEXT,
  feature_key TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  level TEXT NOT NULL
);

ALTER TABLE feature_levels ENABLE ROW LEVEL SECURITY;

-- Table: fee_profiles
CREATE TABLE fee_profiles (
  amount NUMERIC NOT NULL,
  billing_cycle TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  currency TEXT,
  description TEXT,
  frequency TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_active BOOLEAN,
  name TEXT NOT NULL, school_id UUID NOT NULL, tenant_id UUID NOT NULL
);

ALTER TABLE fee_profiles ENABLE ROW LEVEL SECURITY;

-- Table: fee_structures
CREATE TABLE fee_structures ( academic_year_id UUID,
  amount NUMERIC NOT NULL,
  billing_frequency TEXT, created_at TIMESTAMPTZ DEFAULT NOW(),
  currency TEXT,
  description TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_active BOOLEAN,
  name TEXT NOT NULL,
  program_id UUID, school_id UUID NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE fee_structures ENABLE ROW LEVEL SECURITY;

-- Table: fee_types
CREATE TABLE fee_types (
  applies_to_levels TEXT,
  category TEXT,
  code TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW(),
  default_amount NUMERIC,
  description TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_mandatory BOOLEAN,
  is_recurring BOOLEAN,
  name TEXT NOT NULL, school_id UUID NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE fee_types ENABLE ROW LEVEL SECURITY;

-- Table: fee_waivers
CREATE TABLE fee_waivers (
  approved_at TEXT,
  approved_by TEXT, created_at TIMESTAMPTZ DEFAULT NOW(),
  fee_type_id TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reason TEXT NOT NULL,
  status TEXT, student_id UUID NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW(),
  valid_from TEXT NOT NULL,
  valid_until TEXT,
  waiver_amount NUMERIC,
  waiver_percentage NUMERIC,
  waiver_type TEXT NOT NULL
);

ALTER TABLE fee_waivers ENABLE ROW LEVEL SECURITY;

-- Table: grade_audits
CREATE TABLE grade_audits (
  changed_by TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  grade_id TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  new_grade TEXT,
  new_score NUMERIC,
  old_grade TEXT,
  old_score NUMERIC,
  reason TEXT
);

ALTER TABLE grade_audits ENABLE ROW LEVEL SECURITY;

-- Table: grade_distribution
CREATE TABLE grade_distribution ( assessment_id UUID NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW(),
  grade_letter TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  percentage NUMERIC,
  student_count NUMERIC, tenant_id UUID NOT NULL
);

ALTER TABLE grade_distribution ENABLE ROW LEVEL SECURITY;

-- Table: grade_scale_definitions
CREATE TABLE grade_scale_definitions ( created_at TIMESTAMPTZ DEFAULT NOW(),
  description TEXT,
  gpa_value NUMERIC,
  grade_letter TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  max_score NUMERIC NOT NULL,
  min_score NUMERIC NOT NULL, school_id UUID,
  sort_order NUMERIC, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE grade_scale_definitions ENABLE ROW LEVEL SECURITY;

-- Table: grade_scale_settings
CREATE TABLE grade_scale_settings ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_default BOOLEAN,
  name TEXT NOT NULL,
  scale_data JSONB NOT NULL, tenant_id UUID NOT NULL
);

ALTER TABLE grade_scale_settings ENABLE ROW LEVEL SECURITY;

-- Table: grades
CREATE TABLE grades ( assessment_id UUID NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  grade TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  recorded_at TEXT NOT NULL, recorded_by UUID,
  remarks TEXT,
  score NUMERIC, student_id UUID NOT NULL
);

ALTER TABLE grades ENABLE ROW LEVEL SECURITY;

-- Table: grading_rubrics
CREATE TABLE grading_rubrics ( created_at TIMESTAMPTZ DEFAULT NOW(), created_by UUID,
  description TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  max_points NUMERIC,
  name TEXT NOT NULL,
  rubric_data JSONB NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE grading_rubrics ENABLE ROW LEVEL SECURITY;

-- Table: grading_systems
CREATE TABLE grading_systems (
  applies_to TEXT, created_at TIMESTAMPTZ DEFAULT NOW(),  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_active BOOLEAN,
  min_pass_percentage NUMERIC,
  name TEXT NOT NULL, school_id UUID, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE grading_systems ENABLE ROW LEVEL SECURITY;

-- Table: guardians
CREATE TABLE guardians (
  address TEXT,
  alternate_email TEXT,
  city TEXT,
  country TEXT, created_at TIMESTAMPTZ DEFAULT NOW(),
  email TEXT,
  employer TEXT,
  full_name TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_primary BOOLEAN,
  occupation TEXT,
  phone TEXT,
  postal_code TEXT, profile_id UUID,
  relationship TEXT NOT NULL, student_id UUID NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW(),
  work_phone TEXT
);

ALTER TABLE guardians ENABLE ROW LEVEL SECURITY;

-- Table: hod_assignments
CREATE TABLE hod_assignments (
  assigned_at TEXT,
  assigned_by TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW(), department_id UUID NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  new_hod_id TEXT NOT NULL,
  old_hod_id TEXT,
  reason TEXT, school_id UUID NOT NULL, tenant_id UUID NOT NULL
);

ALTER TABLE hod_assignments ENABLE ROW LEVEL SECURITY;

-- Table: hostel_blocks
CREATE TABLE hostel_blocks (
  block_code TEXT NOT NULL,
  block_name TEXT NOT NULL,
  capacity NUMERIC NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW(),
  facilities TEXT,
  gender TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  occupied NUMERIC, school_id UUID NOT NULL,
  status TEXT, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW(),
  warden_name TEXT,
  warden_phone TEXT
);

ALTER TABLE hostel_blocks ENABLE ROW LEVEL SECURITY;

-- Table: hostel_rooms
CREATE TABLE hostel_rooms (
  amenities TEXT,
  block_id TEXT NOT NULL,
  capacity NUMERIC NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW(),
  floor_number NUMERIC,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  occupied NUMERIC,
  room_number TEXT NOT NULL,
  room_type TEXT,
  status TEXT, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE hostel_rooms ENABLE ROW LEVEL SECURITY;

-- Table: households
CREATE TABLE households (
  address TEXT, created_at TIMESTAMPTZ DEFAULT NOW(),
  household_name TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  notes TEXT,
  primary_contact_email TEXT,
  primary_contact_name TEXT,
  primary_contact_phone TEXT, school_id UUID NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE households ENABLE ROW LEVEL SECURITY;

-- Table: idempotency_keys
CREATE TABLE idempotency_keys ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, expires_at TIMESTAMPTZ NOT NULL,
  key TEXT NOT NULL,
  response_data JSONB,
  status TEXT NOT NULL
);

ALTER TABLE idempotency_keys ENABLE ROW LEVEL SECURITY;

-- Table: impersonation_sessions
CREATE TABLE impersonation_sessions (
  admin_user_id TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  ended_at TEXT, expires_at TIMESTAMPTZ NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  metadata JSONB,
  reason TEXT NOT NULL,
  started_at TEXT NOT NULL,
  target_tenant_id TEXT NOT NULL,
  target_user_id TEXT NOT NULL
);

ALTER TABLE impersonation_sessions ENABLE ROW LEVEL SECURITY;

-- Table: import_audit_log
CREATE TABLE import_audit_log (
  completed_at TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  entity_type TEXT NOT NULL,
  file_hash TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  imported_by TEXT NOT NULL,
  rows_created NUMERIC,
  rows_failed NUMERIC,
  rows_updated NUMERIC, school_id UUID NOT NULL,
  started_at TEXT NOT NULL,
  status TEXT NOT NULL, tenant_id UUID NOT NULL,
  total_rows NUMERIC NOT NULL
);

ALTER TABLE import_audit_log ENABLE ROW LEVEL SECURITY;

-- Table: import_history
CREATE TABLE import_history (
  completed_at TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  error_details JSONB,
  file_name TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  import_type TEXT NOT NULL,
  records_duplicates NUMERIC NOT NULL,
  records_failed NUMERIC NOT NULL,
  records_success NUMERIC NOT NULL,
  records_total NUMERIC NOT NULL, school_id UUID,
  started_at TEXT NOT NULL,
  status TEXT NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, user_id UUID NOT NULL
);

ALTER TABLE import_history ENABLE ROW LEVEL SECURITY;

-- Table: import_idempotency_keys
CREATE TABLE import_idempotency_keys ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  entity_type TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  idempotency_key TEXT NOT NULL,
  result JSONB NOT NULL, tenant_id UUID NOT NULL
);

ALTER TABLE import_idempotency_keys ENABLE ROW LEVEL SECURITY;

-- Table: import_locks
CREATE TABLE import_locks (
  entity_type TEXT NOT NULL, expires_at TIMESTAMPTZ NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  locked_at TEXT NOT NULL,
  locked_by TEXT NOT NULL, tenant_id UUID NOT NULL
);

ALTER TABLE import_locks ENABLE ROW LEVEL SECURITY;

-- Table: institutional_domains
CREATE TABLE institutional_domains ( created_at TIMESTAMPTZ DEFAULT NOW(), created_by UUID,
  description TEXT,
  domain TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_active BOOLEAN, school_id UUID, tenant_id UUID NOT NULL
);

ALTER TABLE institutional_domains ENABLE ROW LEVEL SECURITY;

-- Table: integration_logs
CREATE TABLE integration_logs ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  direction TEXT NOT NULL,
  duration_ms NUMERIC,
  endpoint TEXT,
  error_message TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  integration_type TEXT NOT NULL,
  method TEXT,
  request_body JSONB,
  response_body JSONB,
  status_code NUMERIC, tenant_id UUID NOT NULL
);

ALTER TABLE integration_logs ENABLE ROW LEVEL SECURITY;

-- Table: integration_settings
CREATE TABLE integration_settings (
  configuration JSONB, created_at TIMESTAMPTZ DEFAULT NOW(),
  credentials_encrypted TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  integration_type TEXT NOT NULL,
  is_enabled BOOLEAN,
  last_sync_at TEXT, tenant_id UUID NOT NULL,
  test_mode BOOLEAN, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE integration_settings ENABLE ROW LEVEL SECURITY;

-- Table: invoice_items
CREATE TABLE invoice_items (
  amount NUMERIC NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  description TEXT NOT NULL,
  fee_profile_id TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), invoice_id UUID NOT NULL,
  quantity NUMERIC
);

ALTER TABLE invoice_items ENABLE ROW LEVEL SECURITY;

-- Table: invoice_templates
CREATE TABLE invoice_templates ( created_at TIMESTAMPTZ DEFAULT NOW(),
  footer_text TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_default BOOLEAN,
  logo_url TEXT,
  name TEXT NOT NULL,
  template_html TEXT NOT NULL, tenant_id UUID NOT NULL,
  terms_and_conditions TEXT, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE invoice_templates ENABLE ROW LEVEL SECURITY;

-- Table: invoices
CREATE TABLE invoices ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, created_by UUID, due_date DATE,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_date TEXT,
  invoice_number TEXT NOT NULL,
  notes TEXT,
  paid_amount NUMERIC, school_id UUID NOT NULL,
  status TEXT, student_id UUID NOT NULL, tenant_id UUID NOT NULL, term_id UUID,
  total_amount NUMERIC NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;

-- Table: library_books
CREATE TABLE library_books (
  author TEXT NOT NULL,
  available_copies NUMERIC NOT NULL,
  category TEXT NOT NULL,
  cover_url TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  description TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  isbn TEXT,
  location TEXT,
  publication_year NUMERIC,
  publisher TEXT, school_id UUID NOT NULL, tenant_id UUID NOT NULL,
  title TEXT NOT NULL,
  total_copies NUMERIC NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE library_books ENABLE ROW LEVEL SECURITY;

-- Table: library_checkouts
CREATE TABLE library_checkouts (
  book_id TEXT NOT NULL,
  checkout_date TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW(), due_date DATE NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  return_date TEXT, staff_id UUID,
  status TEXT, student_id UUID, tenant_id UUID NOT NULL
);

ALTER TABLE library_checkouts ENABLE ROW LEVEL SECURITY;

-- Table: library_transactions
CREATE TABLE library_transactions (
  book_id TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, due_date DATE NOT NULL,
  fine_amount NUMERIC,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  issue_date TEXT NOT NULL,
  issued_by TEXT,
  notes TEXT,
  return_date TEXT,
  returned_by TEXT,
  status TEXT NOT NULL, student_id UUID NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE library_transactions ENABLE ROW LEVEL SECURITY;

-- Table: mean_score_cache
CREATE TABLE mean_score_cache ( assessment_id UUID NOT NULL,
  calculated_at TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  mean_score NUMERIC NOT NULL,
  student_count NUMERIC NOT NULL
);

ALTER TABLE mean_score_cache ENABLE ROW LEVEL SECURITY;

-- Table: message_approvals
CREATE TABLE message_approvals ( created_at TIMESTAMPTZ DEFAULT NOW(),  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  message_id TEXT NOT NULL,
  message_preview TEXT,
  recipient_count NUMERIC NOT NULL,
  rejection_reason TEXT,
  requested_by TEXT NOT NULL,
  requested_by_profile JSONB,
  reviewed_at TEXT,
  reviewed_by TEXT,
  reviewed_by_profile JSONB,
  reviewer_role TEXT,
  status TEXT NOT NULL, tenant_id UUID NOT NULL
);

ALTER TABLE message_approvals ENABLE ROW LEVEL SECURITY;

-- Table: message_channels
CREATE TABLE message_channels (
  channel_type TEXT NOT NULL,
  configuration JSONB, created_at TIMESTAMPTZ DEFAULT NOW(),  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_active BOOLEAN,
  provider TEXT, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE message_channels ENABLE ROW LEVEL SECURITY;

-- Table: message_deliveries
CREATE TABLE message_deliveries (
  channel_type TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW(),
  delivered_at TEXT,
  error_message TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  message_id TEXT NOT NULL, recipient_id UUID NOT NULL,
  sent_at TEXT,
  status TEXT NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE message_deliveries ENABLE ROW LEVEL SECURITY;

-- Table: message_opt_ins
CREATE TABLE message_opt_ins (
  channel_type TEXT NOT NULL,
  consented_at TEXT, created_at TIMESTAMPTZ DEFAULT NOW(),  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  opted_in BOOLEAN,
  revoked_at TEXT, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW(), user_id UUID NOT NULL
);

ALTER TABLE message_opt_ins ENABLE ROW LEVEL SECURITY;

-- Table: messages
CREATE TABLE messages (
  body TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  priority TEXT NOT NULL,
  read BOOLEAN NOT NULL,
  recipient_ids TEXT NOT NULL, sender_id UUID NOT NULL,
  subject TEXT NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- Table: mfa_settings
CREATE TABLE mfa_settings ( created_at TIMESTAMPTZ DEFAULT NOW(),  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_enabled BOOLEAN,
  method TEXT NOT NULL,
  phone_number TEXT, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW(), user_id UUID NOT NULL, verified_at TIMESTAMPTZ
);

ALTER TABLE mfa_settings ENABLE ROW LEVEL SECURITY;

-- Table: mpesa_settings
CREATE TABLE mpesa_settings (
  consumer_key TEXT NOT NULL,
  consumer_secret TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  environment TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_active BOOLEAN,
  passkey TEXT NOT NULL,
  shortcode TEXT NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE mpesa_settings ENABLE ROW LEVEL SECURITY;

-- Table: network_users
CREATE TABLE network_users ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  network_id TEXT NOT NULL,
  role TEXT NOT NULL, user_id UUID NOT NULL
);

ALTER TABLE network_users ENABLE ROW LEVEL SECURITY;

-- Table: networks
CREATE TABLE networks ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  description TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL, organization_id UUID NOT NULL
);

ALTER TABLE networks ENABLE ROW LEVEL SECURITY;

-- Table: notification_preferences
CREATE TABLE notification_preferences (
  announcement_notifications BOOLEAN,
  attendance_notifications BOOLEAN, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  email_enabled BOOLEAN,
  fee_notifications BOOLEAN,
  grades_notifications BOOLEAN,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  push_enabled BOOLEAN,
  quiet_hours_enabled BOOLEAN,
  quiet_hours_end TEXT,
  quiet_hours_start TEXT,
  sms_enabled BOOLEAN, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, user_id UUID NOT NULL,
  whatsapp_enabled BOOLEAN
);

ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;

-- Table: notification_templates
CREATE TABLE notification_templates (
  body TEXT NOT NULL,
  channel TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  subject TEXT, tenant_id UUID NOT NULL,
  variables JSONB
);

ALTER TABLE notification_templates ENABLE ROW LEVEL SECURITY;

-- Table: notifications
CREATE TABLE notifications (
  action_completed BOOLEAN,
  action_completed_at TEXT,
  action_required BOOLEAN,
  action_url TEXT,
  body TEXT NOT NULL,
  category TEXT,
  channel TEXT NOT NULL,
  click_count NUMERIC, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  dismissed BOOLEAN,
  dismissed_at TEXT,
  error TEXT, expires_at TIMESTAMPTZ,
  first_clicked_at TEXT,
  group_key TEXT,
  grouped_notification_id TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  image_url TEXT,
  is_read BOOLEAN,
  last_clicked_at TEXT,
  metadata JSONB,
  notification_type TEXT,
  priority TEXT,
  read_at TEXT, recipient_id UUID NOT NULL,
  recipient_profile JSONB,
  sent_at TEXT,
  sound TEXT,
  status TEXT,
  subject TEXT,
  template_id TEXT, tenant_id UUID NOT NULL,
  vibrate BOOLEAN
);

ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Table: offline_packs
CREATE TABLE offline_packs ( course_id UUID, created_at TIMESTAMPTZ DEFAULT NOW(), created_by UUID, department_id UUID,
  description TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  manifest JSONB NOT NULL,
  name TEXT NOT NULL,
  size_bytes NUMERIC, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE offline_packs ENABLE ROW LEVEL SECURITY;

-- Table: offline_sync_queue
CREATE TABLE offline_sync_queue (
  attempts NUMERIC NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  entity_id TEXT,
  entity_type TEXT NOT NULL,
  error_message TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  max_attempts NUMERIC NOT NULL,
  operation_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  processed_at TEXT,
  status TEXT NOT NULL, tenant_id UUID NOT NULL, user_id UUID NOT NULL
);

ALTER TABLE offline_sync_queue ENABLE ROW LEVEL SECURITY;

-- Table: onboarding_state
CREATE TABLE onboarding_state (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL,
  tenant_id UUID,
  persona TEXT NOT NULL,
  current_step NUMERIC DEFAULT 0,
  total_steps NUMERIC NOT NULL,
  completed_steps TEXT[] DEFAULT '{}',
  skipped_steps JSONB DEFAULT '[]'::JSONB,
  correlation_id TEXT,
  metadata JSONB DEFAULT '{}'::JSONB,
  started_at TIMESTAMPTZ DEFAULT NOW(),
  last_updated_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE onboarding_state ENABLE ROW LEVEL SECURITY;

-- Table: org_users
CREATE TABLE org_users ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), organization_id UUID NOT NULL,
  role TEXT NOT NULL, user_id UUID NOT NULL
);

ALTER TABLE org_users ENABLE ROW LEVEL SECURITY;

-- Table: organization_billing_contacts
CREATE TABLE organization_billing_contacts (
  billing_contact_name TEXT,
  billing_email TEXT,
  billing_phone TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), organization_id UUID, tenant_id UUID, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE organization_billing_contacts ENABLE ROW LEVEL SECURITY;

-- Table: organization_institutions
CREATE TABLE organization_institutions (
  assigned_at TEXT,
  assigned_by TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  institution_id TEXT NOT NULL,
  notes TEXT, organization_id UUID NOT NULL,
  status TEXT, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE organization_institutions ENABLE ROW LEVEL SECURITY;



-- Table: otp_attempts
CREATE TABLE otp_attempts (
  attempt_time TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ip_address TEXT, parent_id UUID NOT NULL,
  success BOOLEAN NOT NULL,
  verification_method TEXT NOT NULL
);

ALTER TABLE otp_attempts ENABLE ROW LEVEL SECURITY;

-- Table: otp_codes
CREATE TABLE otp_codes (
  code TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, expires_at TIMESTAMPTZ NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), parent_id UUID NOT NULL,
  used BOOLEAN NOT NULL,
  verification_method TEXT NOT NULL
);

ALTER TABLE otp_codes ENABLE ROW LEVEL SECURITY;

-- Table: otp_verifications
CREATE TABLE otp_verifications (
  attempts NUMERIC NOT NULL,
  code TEXT,
  code_hash TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW(), expires_at TIMESTAMPTZ NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  phone TEXT,
  phone_number TEXT NOT NULL,
  provider TEXT,
  verification_id TEXT,
  verified BOOLEAN, verified_at TIMESTAMPTZ
);

ALTER TABLE otp_verifications ENABLE ROW LEVEL SECURITY;

-- Table: parameter_catalog
CREATE TABLE parameter_catalog ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  description TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  key TEXT NOT NULL,
  name TEXT NOT NULL,
  pricing_tiers JSONB,
  unit TEXT
);

ALTER TABLE parameter_catalog ENABLE ROW LEVEL SECURITY;

-- Table: parent_verifications
CREATE TABLE parent_verifications ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, expires_at TIMESTAMPTZ NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), parent_id UUID NOT NULL, student_id UUID NOT NULL,
  verification_code TEXT NOT NULL, verified_at TIMESTAMPTZ
);

ALTER TABLE parent_verifications ENABLE ROW LEVEL SECURITY;

-- Table: payment_gateways
CREATE TABLE payment_gateways (
  configuration JSONB, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_active BOOLEAN,
  provider TEXT NOT NULL,
  supported_currencies TEXT, tenant_id UUID NOT NULL,
  test_mode BOOLEAN, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE payment_gateways ENABLE ROW LEVEL SECURITY;

-- Table: payment_reconciliation
CREATE TABLE payment_reconciliation (
  bank_reference TEXT,
  bank_statement_date TEXT, created_at TIMESTAMPTZ DEFAULT NOW(),
  discrepancy_amount NUMERIC,
  discrepancy_notes TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), payment_id UUID NOT NULL,
  reconciled_at TEXT,
  reconciled_by TEXT,
  status TEXT, tenant_id UUID NOT NULL
);

ALTER TABLE payment_reconciliation ENABLE ROW LEVEL SECURITY;

-- Table: payment_schedules
CREATE TABLE payment_schedules (
  amount NUMERIC NOT NULL,
  auto_charge BOOLEAN, created_at TIMESTAMPTZ DEFAULT NOW(), due_date DATE NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), invoice_id UUID NOT NULL,
  paid_amount NUMERIC,
  reminder_sent BOOLEAN,
  reminder_sent_at TEXT,
  status TEXT, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE payment_schedules ENABLE ROW LEVEL SECURITY;

-- Table: payment_transactions
CREATE TABLE payment_transactions (
  amount NUMERIC NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  currency TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), payment_id UUID NOT NULL,
  provider TEXT NOT NULL,
  provider_transaction_id TEXT,
  response_data JSONB,
  status TEXT NOT NULL, tenant_id UUID NOT NULL
);

ALTER TABLE payment_transactions ENABLE ROW LEVEL SECURITY;

-- Table: payment_webhooks
CREATE TABLE payment_webhooks ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  error_message TEXT,
  event_type TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  payload JSONB NOT NULL,
  processed BOOLEAN,
  processed_at TEXT,
  provider TEXT NOT NULL,
  signature TEXT, tenant_id UUID NOT NULL
);

ALTER TABLE payment_webhooks ENABLE ROW LEVEL SECURITY;

-- Table: payments
CREATE TABLE payments (
  amount NUMERIC NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), invoice_id UUID NOT NULL,
  metadata JSONB,
  payment_date TEXT NOT NULL,
  payment_method TEXT NOT NULL,
  reference TEXT,
  status TEXT, tenant_id UUID NOT NULL,
  transaction_id TEXT
);

ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

-- Table: performance_metrics
CREATE TABLE performance_metrics ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  device_type TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  metric_name TEXT NOT NULL,
  page_route TEXT NOT NULL, tenant_id UUID,
  user_agent TEXT,
  value NUMERIC NOT NULL
);

ALTER TABLE performance_metrics ENABLE ROW LEVEL SECURITY;

-- Table: plan_builder_catalog
CREATE TABLE plan_builder_catalog (
  addon_keys TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  display_order NUMERIC NOT NULL,
  feature_keys TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  parameter_keys TEXT,
  section_name TEXT NOT NULL
);

ALTER TABLE plan_builder_catalog ENABLE ROW LEVEL SECURITY;

-- Table: plan_catalog
CREATE TABLE plan_catalog (
  annual_price NUMERIC NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  description TEXT,
  display_name TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_active BOOLEAN NOT NULL,
  metadata JSONB,
  monthly_price NUMERIC NOT NULL,
  sort_order NUMERIC NOT NULL,
  tier_name TEXT NOT NULL,
  trial_days NUMERIC NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE plan_catalog ENABLE ROW LEVEL SECURITY;

-- Table: plan_definitions
CREATE TABLE plan_definitions ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  description TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_group_plan BOOLEAN,
  metadata JSONB,
  monthly_price NUMERIC,
  name TEXT NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  yearly_price NUMERIC
);

ALTER TABLE plan_definitions ENABLE ROW LEVEL SECURITY;

-- Table: plan_entitlements
CREATE TABLE plan_entitlements ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  feature_key TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_enabled BOOLEAN,
  limit_value NUMERIC,
  metadata JSONB
);

ALTER TABLE plan_entitlements ENABLE ROW LEVEL SECURITY;

-- Table: plan_features
CREATE TABLE plan_features ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  feature_key TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_enabled BOOLEAN NOT NULL,
  limit_value NUMERIC,
  metadata JSONB, plan_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE plan_features ENABLE ROW LEVEL SECURITY;

-- Table: plan_instances
CREATE TABLE plan_instances (
  annual_price NUMERIC, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  effective_date TEXT NOT NULL, end_date DATE,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  monthly_price NUMERIC NOT NULL, organization_id UUID NOT NULL,
  template_id TEXT,
  template_snapshot JSONB NOT NULL, tenant_id UUID, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE plan_instances ENABLE ROW LEVEL SECURITY;

-- Table: plan_templates
CREATE TABLE plan_templates ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  features JSONB NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  parameters JSONB NOT NULL,
  pricing JSONB NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  version NUMERIC NOT NULL
);

ALTER TABLE plan_templates ENABLE ROW LEVEL SECURITY;

-- Table: pricing_rules
CREATE TABLE pricing_rules (
  config JSONB NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  effective_date TEXT NOT NULL, end_date DATE,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL
);

ALTER TABLE pricing_rules ENABLE ROW LEVEL SECURITY;

-- Table: pricing_tiers
CREATE TABLE pricing_tiers ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  currency TEXT NOT NULL,
  display_name TEXT NOT NULL,
  display_order NUMERIC NOT NULL,
  features JSONB NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_active BOOLEAN NOT NULL,
  max_students NUMERIC,
  name TEXT NOT NULL,
  price_annual NUMERIC,
  price_monthly NUMERIC NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE pricing_tiers ENABLE ROW LEVEL SECURITY;

-- Table: principal_invitations
CREATE TABLE principal_invitations (
  accepted_at TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, expires_at TIMESTAMPTZ NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invitation_token TEXT NOT NULL,
  invited_at TEXT NOT NULL,
  invited_by TEXT,
  metadata JSONB,
  principal_email TEXT NOT NULL,
  principal_name TEXT NOT NULL,
  principal_phone TEXT NOT NULL,
  school_country TEXT NOT NULL,
  school_level TEXT NOT NULL,
  school_name TEXT NOT NULL,
  status TEXT NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE principal_invitations ENABLE ROW LEVEL SECURITY;

-- Table: principal_transfer_requests
CREATE TABLE principal_transfer_requests ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  decided_at TEXT,
  decided_by TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  new_email TEXT NOT NULL,
  reason TEXT,
  requested_by TEXT NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE principal_transfer_requests ENABLE ROW LEVEL SECURITY;

-- Table: programs
CREATE TABLE programs ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  description TEXT,
  duration_years NUMERIC,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  level TEXT NOT NULL,
  name TEXT NOT NULL, school_id UUID NOT NULL
);

ALTER TABLE programs ENABLE ROW LEVEL SECURITY;

-- Table: rate_limit_configs
CREATE TABLE rate_limit_configs ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  enabled BOOLEAN NOT NULL,
  endpoint_key TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  max_requests NUMERIC NOT NULL,
  scope TEXT NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  window_seconds NUMERIC NOT NULL
);

ALTER TABLE rate_limit_configs ENABLE ROW LEVEL SECURITY;

-- Table: rate_limit_log
CREATE TABLE rate_limit_log ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ip_address TEXT,
  operation_key TEXT NOT NULL, tenant_id UUID NOT NULL, user_id UUID
);

ALTER TABLE rate_limit_log ENABLE ROW LEVEL SECURITY;

-- Table: rate_limit_usage
CREATE TABLE rate_limit_usage ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  endpoint_key TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  last_request_at TEXT NOT NULL,
  request_count NUMERIC NOT NULL,
  scope_id TEXT NOT NULL,
  scope_type TEXT NOT NULL,
  window_end TEXT NOT NULL,
  window_start TEXT NOT NULL
);

ALTER TABLE rate_limit_usage ENABLE ROW LEVEL SECURITY;

-- Table: reauth_sessions
CREATE TABLE reauth_sessions (
  completed BOOLEAN, created_at TIMESTAMPTZ DEFAULT NOW(), expires_at TIMESTAMPTZ NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ip_address TEXT,
  metadata JSONB,
  reason TEXT,
  user_agent TEXT, user_id UUID NOT NULL
);

ALTER TABLE reauth_sessions ENABLE ROW LEVEL SECURITY;

-- Table: receipt_templates
CREATE TABLE receipt_templates ( created_at TIMESTAMPTZ DEFAULT NOW(),
  footer_text TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  include_barcode BOOLEAN,
  include_qr_code BOOLEAN,
  is_default BOOLEAN,
  logo_url TEXT,
  name TEXT NOT NULL,
  template_html TEXT NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE receipt_templates ENABLE ROW LEVEL SECURITY;

-- Table: receipts
CREATE TABLE receipts ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  issued_at TEXT NOT NULL,
  issued_by TEXT,
  issued_to TEXT, payment_id UUID NOT NULL,
  receipt_number TEXT NOT NULL
);

ALTER TABLE receipts ENABLE ROW LEVEL SECURITY;

-- Table: reminder_schedule
CREATE TABLE reminder_schedule ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), invoice_id UUID NOT NULL,
  reminder_type TEXT NOT NULL,
  scheduled_at TEXT NOT NULL,
  sent_at TEXT,
  status TEXT, tenant_id UUID NOT NULL
);

ALTER TABLE reminder_schedule ENABLE ROW LEVEL SECURITY;

-- Table: report_templates
CREATE TABLE report_templates ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, created_by UUID,
  description TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_active BOOLEAN,
  layout TEXT,
  name TEXT NOT NULL, organization_id UUID,
  template_data JSONB NOT NULL,
  template_type TEXT NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  variables JSONB
);

ALTER TABLE report_templates ENABLE ROW LEVEL SECURITY;

-- Table: role_descriptions
CREATE TABLE role_descriptions ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  description TEXT NOT NULL,
  display_name TEXT NOT NULL,
  hierarchy_level NUMERIC NOT NULL,
  permissions JSONB,
  role TEXT NOT NULL
);

ALTER TABLE role_descriptions ENABLE ROW LEVEL SECURITY;

-- Table: role_permissions
CREATE TABLE role_permissions (
  action TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  resource TEXT NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;

-- Table: scholarships
CREATE TABLE scholarships (
  coverage_amount NUMERIC,
  coverage_percentage NUMERIC, created_at TIMESTAMPTZ DEFAULT NOW(),
  criteria JSONB,
  description TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  scholarship_type TEXT NOT NULL, school_id UUID NOT NULL,
  slots_available NUMERIC,
  slots_awarded NUMERIC,
  status TEXT, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW(),
  valid_from TEXT NOT NULL,
  valid_until TEXT
);

ALTER TABLE scholarships ENABLE ROW LEVEL SECURITY;



-- Table: security_audit_log
CREATE TABLE security_audit_log ( created_at TIMESTAMPTZ DEFAULT NOW(),
  description TEXT NOT NULL,
  event_type TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ip_address TEXT,
  metadata JSONB,
  screen_resolution TEXT,
  severity TEXT NOT NULL, tenant_id UUID,
  url TEXT,
  user_agent TEXT, user_id UUID
);

ALTER TABLE security_audit_log ENABLE ROW LEVEL SECURITY;

-- Table: security_settings
CREATE TABLE security_settings ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  login_notifications BOOLEAN,
  security_questions JSONB,
  session_timeout NUMERIC,
  two_factor_enabled BOOLEAN, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, user_id UUID NOT NULL
);

ALTER TABLE security_settings ENABLE ROW LEVEL SECURITY;

-- Table: signup_intents
CREATE TABLE signup_intents (
  choice TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW(),
  email TEXT NOT NULL, expires_at TIMESTAMPTZ NOT NULL,
  full_name TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  password_hash TEXT NOT NULL,
  status TEXT,
  token TEXT NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE signup_intents ENABLE ROW LEVEL SECURITY;

-- Table: sms_settings
CREATE TABLE sms_settings (
  account_sid TEXT,
  api_key TEXT,
  auth_token TEXT,
  callback_url TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_enabled BOOLEAN NOT NULL,
  is_sandbox BOOLEAN NOT NULL,
  provider TEXT NOT NULL, sender_id UUID, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  username TEXT
);

ALTER TABLE sms_settings ENABLE ROW LEVEL SECURITY;

-- Table: sso_settings
CREATE TABLE sso_settings (
  attribute_mapping JSONB,
  certificate TEXT,
  client_id TEXT,
  client_secret TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  entity_id TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_enabled BOOLEAN NOT NULL,
  provider TEXT,
  provider_type TEXT NOT NULL,
  redirect_uri TEXT,
  sso_url TEXT, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE sso_settings ENABLE ROW LEVEL SECURITY;

-- Table: staff
CREATE TABLE staff ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  email TEXT,
  employee_id TEXT NOT NULL,
  first_name TEXT NOT NULL, hire_date DATE,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  last_name TEXT NOT NULL,
  phone TEXT, profile_id UUID NOT NULL, school_id UUID NOT NULL,
  status TEXT, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE staff ENABLE ROW LEVEL SECURITY;

-- Table: staff_departments
CREATE TABLE staff_departments ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, department_id UUID NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_primary BOOLEAN, staff_id UUID NOT NULL
);

ALTER TABLE staff_departments ENABLE ROW LEVEL SECURITY;

-- Table: staff_documents
CREATE TABLE staff_documents ( created_at TIMESTAMPTZ DEFAULT NOW(),
  document_type TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size NUMERIC,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  mime_type TEXT, staff_id UUID NOT NULL, tenant_id UUID NOT NULL,
  title TEXT NOT NULL,
  uploaded_at TEXT,
  uploaded_by TEXT,
  verified BOOLEAN, verified_at TIMESTAMPTZ, verified_by UUID
);

ALTER TABLE staff_documents ENABLE ROW LEVEL SECURITY;

-- Table: staff_qualifications
CREATE TABLE staff_qualifications (
  certificate_url TEXT, created_at TIMESTAMPTZ DEFAULT NOW(),  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  institution TEXT NOT NULL,
  qualification_type TEXT NOT NULL, staff_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW(),
  verified BOOLEAN,
  year_obtained NUMERIC
);

ALTER TABLE staff_qualifications ENABLE ROW LEVEL SECURITY;

-- Table: stripe_settings
CREATE TABLE stripe_settings ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  environment TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_active BOOLEAN,
  publishable_key TEXT NOT NULL,
  secret_key TEXT NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  webhook_secret TEXT
);

ALTER TABLE stripe_settings ENABLE ROW LEVEL SECURITY;

-- Table: stripe_webhook_events
CREATE TABLE stripe_webhook_events ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  event_id TEXT NOT NULL,
  event_type TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  processed_at TEXT NOT NULL
);

ALTER TABLE stripe_webhook_events ENABLE ROW LEVEL SECURITY;

-- Table: student_attendance_summary
CREATE TABLE student_attendance_summary (
  absent_days NUMERIC,
  attendance_rate NUMERIC, created_at TIMESTAMPTZ DEFAULT NOW(),
  excused_days NUMERIC,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  late_days NUMERIC,
  present_days NUMERIC, student_id UUID NOT NULL, tenant_id UUID NOT NULL, term_id UUID NOT NULL,
  total_days NUMERIC, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE student_attendance_summary ENABLE ROW LEVEL SECURITY;

-- Table: student_clubs
CREATE TABLE student_clubs (
  club_id TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW(),  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  join_date TEXT NOT NULL,
  position TEXT,
  status TEXT, student_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE student_clubs ENABLE ROW LEVEL SECURITY;

-- Table: student_documents
CREATE TABLE student_documents ( created_at TIMESTAMPTZ DEFAULT NOW(),
  document_type TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size NUMERIC,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  mime_type TEXT, student_id UUID NOT NULL, tenant_id UUID NOT NULL,
  title TEXT NOT NULL,
  uploaded_at TEXT,
  uploaded_by TEXT,
  verified BOOLEAN, verified_at TIMESTAMPTZ, verified_by UUID
);

ALTER TABLE student_documents ENABLE ROW LEVEL SECURITY;

-- Table: student_fees
CREATE TABLE student_fees ( academic_year_id UUID,
  amount NUMERIC NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW(),
  discount_amount NUMERIC,
  fee_type_id TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  status TEXT, student_id UUID NOT NULL, term_id UUID, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE student_fees ENABLE ROW LEVEL SECURITY;

-- Table: student_guardians
CREATE TABLE student_guardians (
  can_pickup BOOLEAN, created_at TIMESTAMPTZ DEFAULT NOW(),
  emergency_contact BOOLEAN,
  guardian_id TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_primary BOOLEAN,
  relationship TEXT, student_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE student_guardians ENABLE ROW LEVEL SECURITY;

-- Table: student_hostel
CREATE TABLE student_hostel (
  bed_number TEXT,
  check_in_date TEXT NOT NULL,
  check_out_date TEXT, created_at TIMESTAMPTZ DEFAULT NOW(),  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room_id TEXT NOT NULL,
  status TEXT, student_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE student_hostel ENABLE ROW LEVEL SECURITY;

-- Table: student_pin_verification
CREATE TABLE student_pin_verification ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, date_of_birth DATE NOT NULL,
  failed_attempts NUMERIC NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  last_verified_at TEXT,
  locked_until TEXT,
  pin_hash TEXT NOT NULL, student_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE student_pin_verification ENABLE ROW LEVEL SECURITY;

-- Table: student_scholarships
CREATE TABLE student_scholarships (
  awarded_by TEXT,
  awarded_date TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW(), end_date DATE,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  notes TEXT,
  scholarship_id TEXT NOT NULL, start_date DATE NOT NULL,
  status TEXT, student_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE student_scholarships ENABLE ROW LEVEL SECURITY;

-- Table: student_transfers
CREATE TABLE student_transfers (
  approved_at TEXT,
  approved_by TEXT, created_at TIMESTAMPTZ DEFAULT NOW(),
  from_school_id UUID,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reason TEXT,
  reason_category TEXT,
  status TEXT, student_id UUID NOT NULL, tenant_id UUID NOT NULL,
  to_school_id TEXT,
  transfer_date TEXT NOT NULL,
  transfer_documents JSONB, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE student_transfers ENABLE ROW LEVEL SECURITY;

-- Table: student_transport
CREATE TABLE student_transport ( created_at TIMESTAMPTZ DEFAULT NOW(), end_date DATE,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  pickup_point TEXT NOT NULL,
  route_id TEXT NOT NULL, start_date DATE NOT NULL,
  status TEXT, student_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE student_transport ENABLE ROW LEVEL SECURITY;

-- Table: students
CREATE TABLE students (
  address TEXT,
  admission_number TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, date_of_birth DATE, enrollment_date DATE,
  first_name TEXT NOT NULL,
  gender TEXT, graduation_date DATE,
  guardian_email TEXT,
  guardian_name TEXT,
  guardian_phone TEXT,
  household_id UUID,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  last_name TEXT NOT NULL,
  medical_info TEXT,
  metadata JSONB, profile_id UUID, school_id UUID NOT NULL,
  status TEXT, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE students ENABLE ROW LEVEL SECURITY;

-- Table: subscription_addons
CREATE TABLE subscription_addons (
  addon_key TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  ends_at TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_active BOOLEAN NOT NULL,
  limit_value NUMERIC,
  starts_at TEXT NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE subscription_addons ENABLE ROW LEVEL SECURITY;

-- Table: subscription_assignments
CREATE TABLE subscription_assignments (
  assigned_at TEXT,
  assigned_by TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  institution_id TEXT NOT NULL,
  notes TEXT,
  status TEXT, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE subscription_assignments ENABLE ROW LEVEL SECURITY;

-- Table: subscription_invoices
CREATE TABLE subscription_invoices (
  billing_period_end TEXT NOT NULL,
  billing_period_start TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  currency TEXT NOT NULL, due_date DATE,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invoice_number TEXT NOT NULL,
  issued_at TEXT,
  last_reminder_sent_at TEXT,
  line_items JSONB, organization_id UUID NOT NULL,
  paid_amount NUMERIC,
  paid_at TEXT,
  plan_instance_id TEXT,
  reminder_count NUMERIC,
  status TEXT NOT NULL,
  subtotal NUMERIC,
  tax_amount NUMERIC, tenant_id UUID,
  total_amount NUMERIC NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  usage_snapshot JSONB
);

ALTER TABLE subscription_invoices ENABLE ROW LEVEL SECURITY;

-- Table: subscription_line_items
CREATE TABLE subscription_line_items (
  amount NUMERIC NOT NULL,
  category TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  description TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), invoice_id UUID NOT NULL,
  quantity NUMERIC, tenant_id UUID,
  unit_price NUMERIC NOT NULL
);

ALTER TABLE subscription_line_items ENABLE ROW LEVEL SECURITY;

-- Table: subscription_payments
CREATE TABLE subscription_payments (
  amount NUMERIC NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  paid_at TEXT,
  payment_method TEXT NOT NULL,
  payment_reference TEXT NOT NULL,
  phone_number TEXT,
  status TEXT NOT NULL,
  subscription_invoice_id TEXT,
  transaction_ref TEXT
);

ALTER TABLE subscription_payments ENABLE ROW LEVEL SECURITY;

-- Table: subscription_plans
CREATE TABLE subscription_plans (
  annual_price NUMERIC NOT NULL,
  billing_cadence TEXT,
  billing_cycle TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW(),
  currency TEXT NOT NULL,
  features JSONB,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_active BOOLEAN,
  limits JSONB,
  max_classes NUMERIC NOT NULL,
  max_storage_gb NUMERIC,
  max_students NUMERIC NOT NULL,
  max_teachers NUMERIC NOT NULL,
  monthly_price NUMERIC NOT NULL,
  name TEXT NOT NULL,
  plan_name TEXT NOT NULL,
  plan_tier TEXT NOT NULL,
  price NUMERIC NOT NULL, tenant_id UUID,
  tier TEXT NOT NULL,
  trial_days NUMERIC, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE subscription_plans ENABLE ROW LEVEL SECURITY;

-- Table: supported_locales
CREATE TABLE supported_locales (
  code TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_active BOOLEAN,
  name TEXT NOT NULL,
  native_name TEXT
);

ALTER TABLE supported_locales ENABLE ROW LEVEL SECURITY;

-- Table: system_health_metrics
CREATE TABLE system_health_metrics ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  metadata JSONB,
  metric_type TEXT NOT NULL,
  recorded_at TEXT NOT NULL, tenant_id UUID NOT NULL,
  unit TEXT NOT NULL,
  value NUMERIC NOT NULL
);

ALTER TABLE system_health_metrics ENABLE ROW LEVEL SECURITY;

-- Table: system_metrics
CREATE TABLE system_metrics ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  metadata JSONB,
  metric_type TEXT NOT NULL,
  recorded_at TEXT NOT NULL, tenant_id UUID,
  unit TEXT NOT NULL,
  value NUMERIC NOT NULL
);

ALTER TABLE system_metrics ENABLE ROW LEVEL SECURITY;

-- Table: system_notifications
CREATE TABLE system_notifications (
  action_url TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, expires_at TIMESTAMPTZ,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_read BOOLEAN,
  message TEXT NOT NULL,
  metadata JSONB,
  notification_type TEXT NOT NULL,
  priority TEXT NOT NULL, tenant_id UUID,
  title TEXT NOT NULL
);

ALTER TABLE system_notifications ENABLE ROW LEVEL SECURITY;

-- Table: system_settings
CREATE TABLE system_settings ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  setting_key TEXT NOT NULL,
  setting_type TEXT,
  setting_value JSONB NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;

-- Table: tenant_addons
CREATE TABLE tenant_addons (
  addon_key TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  ends_at TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_active BOOLEAN NOT NULL,
  limit_value NUMERIC NOT NULL,
  metadata JSONB,
  price NUMERIC NOT NULL,
  starts_at TEXT NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE tenant_addons ENABLE ROW LEVEL SECURITY;

-- Table: tenant_config
CREATE TABLE tenant_config (
  config JSONB NOT NULL,
  config_value TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE tenant_config ENABLE ROW LEVEL SECURITY;

-- Table: tenant_feature_flags
CREATE TABLE tenant_feature_flags ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  feature_key TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_enabled BOOLEAN NOT NULL,
  metadata JSONB,
  rollout_percentage NUMERIC, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE tenant_feature_flags ENABLE ROW LEVEL SECURITY;

-- Table: tenant_feature_overrides
CREATE TABLE tenant_feature_overrides ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  enabled BOOLEAN NOT NULL,
  feature_key TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  parameter_value JSONB, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE tenant_feature_overrides ENABLE ROW LEVEL SECURITY;

-- Table: tenant_plans
CREATE TABLE tenant_plans (
  billing_cycle TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, expires_at TIMESTAMPTZ,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  metadata JSONB,
  started_at TEXT NOT NULL,
  status TEXT NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE tenant_plans ENABLE ROW LEVEL SECURITY;

-- Table: tenant_subscription
CREATE TABLE tenant_subscription (
  cancel_at_period_end BOOLEAN NOT NULL,
  cancelled_at TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, current_period_end DATE NOT NULL, current_period_start DATE NOT NULL,
  grace_period_ends_at TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  metadata JSONB, plan_id UUID NOT NULL,
  status TEXT NOT NULL, tenant_id UUID NOT NULL,
  trial_ends_at TEXT, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE tenant_subscription ENABLE ROW LEVEL SECURITY;

-- Table: terms
CREATE TABLE terms ( academic_year_id UUID NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, end_date DATE NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_current BOOLEAN,
  name TEXT NOT NULL, start_date DATE NOT NULL,
  term_number NUMERIC NOT NULL
);

ALTER TABLE terms ENABLE ROW LEVEL SECURITY;

-- Table: timetable_slots
CREATE TABLE timetable_slots (
  class_section_id UUID NOT NULL, course_id UUID NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  day_of_week NUMERIC NOT NULL,
  end_time TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  room TEXT,
  start_time TEXT NOT NULL,
  teacher_id UUID, tenant_id UUID, term_id UUID NOT NULL
);

ALTER TABLE timetable_slots ENABLE ROW LEVEL SECURITY;

-- Table: timetable_templates
CREATE TABLE timetable_templates ( created_at TIMESTAMPTZ DEFAULT NOW(), created_by UUID,
  description TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_active BOOLEAN,
  name TEXT NOT NULL,
  template_data JSONB NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE timetable_templates ENABLE ROW LEVEL SECURITY;

-- Table: translations
CREATE TABLE translations (
  context TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  locale_code TEXT NOT NULL, tenant_id UUID NOT NULL,
  translation_key TEXT NOT NULL,
  translation_value TEXT NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE translations ENABLE ROW LEVEL SECURITY;

-- Table: transport_routes
CREATE TABLE transport_routes ( created_at TIMESTAMPTZ DEFAULT NOW(),
  description TEXT,
  driver_name TEXT,
  driver_phone TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  monthly_fee NUMERIC,
  pickup_points JSONB,
  route_code TEXT NOT NULL,
  route_name TEXT NOT NULL, school_id UUID NOT NULL,
  status TEXT, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW(),
  vehicle_capacity NUMERIC,
  vehicle_number TEXT
);

ALTER TABLE transport_routes ENABLE ROW LEVEL SECURITY;

-- Table: upgrade_requests
CREATE TABLE upgrade_requests ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  current_plan_id TEXT,
  decided_at TEXT,
  decided_by TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reason TEXT,
  requested_by TEXT NOT NULL,
  requested_features JSONB,
  requested_template_id TEXT, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE upgrade_requests ENABLE ROW LEVEL SECURITY;

-- Table: usage_counters
CREATE TABLE usage_counters (
  counter_key TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  current_value NUMERIC NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  metadata JSONB,
  period_end TEXT NOT NULL,
  period_start TEXT NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

ALTER TABLE usage_counters ENABLE ROW LEVEL SECURITY;

-- Table: usage_events
CREATE TABLE usage_events ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  event_type TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  metadata JSONB,
  quantity NUMERIC NOT NULL, tenant_id UUID NOT NULL
);

ALTER TABLE usage_events ENABLE ROW LEVEL SECURITY;

-- Table: usage_snapshots_daily
CREATE TABLE usage_snapshots_daily (
  api_calls NUMERIC, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  seats_used NUMERIC,
  sms_sent NUMERIC,
  snapshot_date TEXT NOT NULL,
  storage_gb NUMERIC, tenant_id UUID NOT NULL,
  whatsapp_sent NUMERIC
);

ALTER TABLE usage_snapshots_daily ENABLE ROW LEVEL SECURITY;

-- Table: user_accessibility_preferences
CREATE TABLE user_accessibility_preferences ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  dark_mode_style TEXT,
  focus_indicators BOOLEAN,
  high_contrast BOOLEAN,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  keyboard_navigation BOOLEAN,
  large_text BOOLEAN,
  reduce_motion BOOLEAN,
  screen_reader_mode BOOLEAN, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, user_id UUID NOT NULL
);

ALTER TABLE user_accessibility_preferences ENABLE ROW LEVEL SECURITY;

-- Table: user_invitations_v2
CREATE TABLE user_invitations_v2 (
  accepted_at TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  email TEXT NOT NULL, expires_at TIMESTAMPTZ NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  invited_by TEXT NOT NULL,
  role TEXT NOT NULL, tenant_id UUID NOT NULL
);

ALTER TABLE user_invitations_v2 ENABLE ROW LEVEL SECURITY;

-- Table: user_locale_preferences
CREATE TABLE user_locale_preferences ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  date_format TEXT,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  locale_code TEXT NOT NULL,
  time_format TEXT,
  timezone TEXT, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL, user_id UUID NOT NULL
);

ALTER TABLE user_locale_preferences ENABLE ROW LEVEL SECURITY;

-- Table: user_mfa
CREATE TABLE user_mfa ( created_at TIMESTAMPTZ DEFAULT NOW(),  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_verified BOOLEAN,
  method TEXT NOT NULL,
  phone_number TEXT,
  secret TEXT, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW(), user_id UUID NOT NULL, verified_at TIMESTAMPTZ
);

ALTER TABLE user_mfa ENABLE ROW LEVEL SECURITY;



-- Table: user_schools
CREATE TABLE user_schools ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_primary BOOLEAN, school_id UUID NOT NULL, user_id UUID NOT NULL
);

ALTER TABLE user_schools ENABLE ROW LEVEL SECURITY;

-- Table: user_sessions
CREATE TABLE user_sessions ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  device_info JSONB, expires_at TIMESTAMPTZ NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  last_activity_at TEXT,
  revoked_at TEXT,
  started_at TEXT NOT NULL, tenant_id UUID, user_id UUID NOT NULL
);

ALTER TABLE user_sessions ENABLE ROW LEVEL SECURITY;

-- Table: username_identities
CREATE TABLE username_identities (
  canonical_username TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(), user_id UUID NOT NULL,
  username TEXT NOT NULL
);

ALTER TABLE username_identities ENABLE ROW LEVEL SECURITY;

-- Table: webhook_deliveries
CREATE TABLE webhook_deliveries (
  attempts NUMERIC NOT NULL, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  delivered_at TEXT,
  event_type TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  next_retry_at TEXT,
  payload JSONB NOT NULL,
  response_body TEXT,
  response_code NUMERIC,
  status TEXT NOT NULL,
  webhook_endpoint_id TEXT NOT NULL
);

ALTER TABLE webhook_deliveries ENABLE ROW LEVEL SECURITY;

-- Table: webhook_endpoints
CREATE TABLE webhook_endpoints ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  event_types TEXT,
  events TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_active BOOLEAN NOT NULL,
  name TEXT NOT NULL,
  retry_config JSONB,
  secret TEXT NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  url TEXT NOT NULL
);

ALTER TABLE webhook_endpoints ENABLE ROW LEVEL SECURITY;

-- Table: webhook_logs
CREATE TABLE webhook_logs ( created_at TIMESTAMPTZ DEFAULT NOW(),
  event_type TEXT NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  payload JSONB NOT NULL,
  processed BOOLEAN,
  provider TEXT NOT NULL, tenant_id UUID
);

ALTER TABLE webhook_logs ENABLE ROW LEVEL SECURITY;

-- Table: whatsapp_settings
CREATE TABLE whatsapp_settings (
  access_token TEXT,
  business_account_id TEXT, created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  is_enabled BOOLEAN NOT NULL,
  is_sandbox BOOLEAN NOT NULL,
  phone_number_id TEXT,
  provider TEXT NOT NULL, tenant_id UUID NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  webhook_verify_token TEXT
);

ALTER TABLE whatsapp_settings ENABLE ROW LEVEL SECURITY;

-- Table: workflow_executions
CREATE TABLE workflow_executions ( created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  duration_ms NUMERIC,
  error_message TEXT,
  execution_log JSONB NOT NULL,  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  status TEXT NOT NULL,
  trigger_data JSONB,
  workflow_id TEXT NOT NULL
);

ALTER TABLE workflow_executions ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- INDEXES
-- ============================================================================
-- Add indexes for common query patterns
-- Example: CREATE INDEX idx_academic_years_tenant_id ON academic_years(tenant_id);
-- ============================================================================

-- ============================================================================
-- RLS POLICIES
-- ============================================================================
-- Add RLS policies for tenant isolation
-- Example: CREATE POLICY "academic_years_tenant_isolation" ON academic_years FOR ALL USING (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()));
-- ============================================================================



-- ============================================================================
-- COMPREHENSIVE ENHANCEMENTS FOR A+ QUALITY DATABASE
-- ============================================================================

-- ============================================================================
-- ADDITIONAL FOREIGN KEY CONSTRAINTS
-- ============================================================================

-- Core table foreign keys
-- NOTE: profiles.id references auth.users (Supabase-specific, must exist before this runs)
-- If running in plain Postgres, comment out this line or create auth schema first
ALTER TABLE profiles ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE user_roles ADD CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE user_roles ADD CONSTRAINT user_roles_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
ALTER TABLE user_roles ADD CONSTRAINT user_roles_school_id_fkey FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE;
ALTER TABLE user_roles ADD CONSTRAINT user_roles_department_id_fkey FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE CASCADE;

ALTER TABLE tenants ADD CONSTRAINT tenants_country_preset_id_fkey FOREIGN KEY (country_preset_id) REFERENCES country_presets(id);

-- Additional critical foreign keys from types.ts Relationships
ALTER TABLE academic_years ADD CONSTRAINT academic_years_school_id_fkey FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE;
ALTER TABLE academic_years ADD CONSTRAINT academic_years_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

ALTER TABLE schools ADD CONSTRAINT schools_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;

ALTER TABLE accessibility_preferences ADD CONSTRAINT accessibility_preferences_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;

ALTER TABLE profiles ADD CONSTRAINT profiles_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE SET NULL;
ALTER TABLE profiles ADD CONSTRAINT profiles_school_id_fkey FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE SET NULL;

-- Academic structure foreign keys
ALTER TABLE terms ADD CONSTRAINT terms_academic_year_id_fkey FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE CASCADE;

ALTER TABLE courses ADD CONSTRAINT courses_school_id_fkey FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE;
ALTER TABLE courses ADD CONSTRAINT courses_department_id_fkey FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL;
ALTER TABLE courses ADD CONSTRAINT courses_program_id_fkey FOREIGN KEY (program_id) REFERENCES programs(id) ON DELETE SET NULL;

ALTER TABLE class_sections ADD CONSTRAINT class_sections_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
ALTER TABLE class_sections ADD CONSTRAINT class_sections_school_id_fkey FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE;
ALTER TABLE class_sections ADD CONSTRAINT class_sections_program_id_fkey FOREIGN KEY (program_id) REFERENCES programs(id) ON DELETE CASCADE;

ALTER TABLE programs ADD CONSTRAINT programs_school_id_fkey FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE;

ALTER TABLE departments ADD CONSTRAINT departments_tenant_id_fkey FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;
ALTER TABLE departments ADD CONSTRAINT departments_school_id_fkey FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE;

-- ============================================================================
-- COMPREHENSIVE RLS POLICIES (Tenant Isolation + Role-Based Access)
-- ============================================================================

CREATE POLICY "academic_years_tenant_isolation" ON academic_years
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "activities_tenant_isolation" ON activities
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "admission_number_formats_tenant_isolation" ON admission_number_formats
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "analytics_events_tenant_isolation" ON analytics_events
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "api_keys_tenant_isolation" ON api_keys
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "assessment_coverage_tenant_isolation" ON assessment_coverage
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "attendance_records_tenant_isolation" ON attendance_records
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "attendance_sessions_tenant_isolation" ON attendance_sessions
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "audit_logs_tenant_isolation" ON audit_logs
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "automation_workflows_tenant_isolation" ON automation_workflows
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "backup_logs_tenant_isolation" ON backup_logs
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "bank_accounts_tenant_isolation" ON bank_accounts
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "bank_transactions_tenant_isolation" ON bank_transactions
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "bank_transfers_tenant_isolation" ON bank_transfers
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "batch_operations_tenant_isolation" ON batch_operations
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "billing_history_tenant_isolation" ON billing_history
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "broadcast_logs_tenant_isolation" ON broadcast_logs
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "calendar_event_attendees_tenant_isolation" ON calendar_event_attendees
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "calendar_event_reminders_tenant_isolation" ON calendar_event_reminders
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "calendar_events_tenant_isolation" ON calendar_events
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "certificate_templates_tenant_isolation" ON certificate_templates
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "class_sections_tenant_isolation" ON class_sections
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "clubs_tenant_isolation" ON clubs
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "communication_permissions_tenant_isolation" ON communication_permissions
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "communication_quota_usage_tenant_isolation" ON communication_quota_usage
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "communication_settings_tenant_isolation" ON communication_settings
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "communication_templates_tenant_isolation" ON communication_templates
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "communications_tenant_isolation" ON communications
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "consents_tenant_isolation" ON consents
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "contract_overrides_tenant_isolation" ON contract_overrides
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "country_calendar_settings_tenant_isolation" ON country_calendar_settings
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

-- country_presets: Public read access (reference data for onboarding)
CREATE POLICY "country_presets_public_read" ON country_presets
  FOR SELECT USING (true);

CREATE POLICY "departments_tenant_isolation" ON departments
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "email_settings_tenant_isolation" ON email_settings
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "email_whitelist_tenant_isolation" ON email_whitelist
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "enrollment_history_tenant_isolation" ON enrollment_history
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "entitlement_denials_tenant_isolation" ON entitlement_denials
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "error_logs_tenant_isolation" ON error_logs
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "exam_papers_tenant_isolation" ON exam_papers
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "expense_categories_tenant_isolation" ON expense_categories
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "expenses_tenant_isolation" ON expenses
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "fee_profiles_tenant_isolation" ON fee_profiles
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "fee_structures_tenant_isolation" ON fee_structures
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "fee_types_tenant_isolation" ON fee_types
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "fee_waivers_tenant_isolation" ON fee_waivers
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "grade_distribution_tenant_isolation" ON grade_distribution
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "grade_scale_definitions_tenant_isolation" ON grade_scale_definitions
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "grade_scale_settings_tenant_isolation" ON grade_scale_settings
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "grading_rubrics_tenant_isolation" ON grading_rubrics
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "grading_systems_tenant_isolation" ON grading_systems
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "guardians_tenant_isolation" ON guardians
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "hod_assignments_tenant_isolation" ON hod_assignments
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "hostel_blocks_tenant_isolation" ON hostel_blocks
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "households_tenant_isolation" ON households
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "impersonation_sessions_tenant_isolation" ON impersonation_sessions
  FOR ALL USING (
    target_tenant_id IN (SELECT tenant_id::TEXT FROM user_roles WHERE user_id = auth.uid())
    OR EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'platform_admin')
  );

CREATE POLICY "import_audit_log_tenant_isolation" ON import_audit_log
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "import_history_tenant_isolation" ON import_history
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "import_idempotency_keys_tenant_isolation" ON import_idempotency_keys
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "import_locks_tenant_isolation" ON import_locks
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "institutional_domains_tenant_isolation" ON institutional_domains
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "integration_logs_tenant_isolation" ON integration_logs
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "integration_settings_tenant_isolation" ON integration_settings
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "invoice_templates_tenant_isolation" ON invoice_templates
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "invoices_tenant_isolation" ON invoices
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "library_books_tenant_isolation" ON library_books
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "library_checkouts_tenant_isolation" ON library_checkouts
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "library_transactions_tenant_isolation" ON library_transactions
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "message_approvals_tenant_isolation" ON message_approvals
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "message_channels_tenant_isolation" ON message_channels
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "message_deliveries_tenant_isolation" ON message_deliveries
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "message_opt_ins_tenant_isolation" ON message_opt_ins
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "messages_tenant_isolation" ON messages
  FOR SELECT USING (
    sender_id = auth.uid()
    OR recipient_ids LIKE '%' || auth.uid()::TEXT || '%'
  );

CREATE POLICY "messages_insert_own" ON messages
  FOR INSERT WITH CHECK (sender_id = auth.uid());

CREATE POLICY "mfa_settings_tenant_isolation" ON mfa_settings
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "mpesa_settings_tenant_isolation" ON mpesa_settings
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "notification_preferences_tenant_isolation" ON notification_preferences
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "notification_templates_tenant_isolation" ON notification_templates
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "notifications_tenant_isolation" ON notifications
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "offline_packs_tenant_isolation" ON offline_packs
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "offline_sync_queue_tenant_isolation" ON offline_sync_queue
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "onboarding_state_tenant_isolation" ON onboarding_state
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "organization_billing_contacts_tenant_isolation" ON organization_billing_contacts
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "organization_institutions_tenant_isolation" ON organization_institutions
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "payment_gateways_tenant_isolation" ON payment_gateways
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "payment_reconciliation_tenant_isolation" ON payment_reconciliation
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "payment_schedules_tenant_isolation" ON payment_schedules
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "payment_transactions_tenant_isolation" ON payment_transactions
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "payment_webhooks_tenant_isolation" ON payment_webhooks
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "payments_tenant_isolation" ON payments
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "performance_metrics_tenant_isolation" ON performance_metrics
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "plan_instances_tenant_isolation" ON plan_instances
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "principal_invitations_tenant_isolation" ON principal_invitations
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "principal_transfer_requests_tenant_isolation" ON principal_transfer_requests
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "rate_limit_log_tenant_isolation" ON rate_limit_log
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "receipt_templates_tenant_isolation" ON receipt_templates
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "reminder_schedule_tenant_isolation" ON reminder_schedule
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "report_templates_tenant_isolation" ON report_templates
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "role_permissions_tenant_isolation" ON role_permissions
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "scholarships_tenant_isolation" ON scholarships
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "schools_tenant_isolation" ON schools
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "security_audit_log_tenant_isolation" ON security_audit_log
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "sms_settings_tenant_isolation" ON sms_settings
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "sso_settings_tenant_isolation" ON sso_settings
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "staff_documents_tenant_isolation" ON staff_documents
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "stripe_settings_tenant_isolation" ON stripe_settings
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "student_attendance_summary_tenant_isolation" ON student_attendance_summary
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "student_documents_tenant_isolation" ON student_documents
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "student_transfers_tenant_isolation" ON student_transfers
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "subscription_addons_tenant_isolation" ON subscription_addons
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "subscription_assignments_tenant_isolation" ON subscription_assignments
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "subscription_invoices_tenant_isolation" ON subscription_invoices
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "subscription_line_items_tenant_isolation" ON subscription_line_items
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "subscription_plans_tenant_isolation" ON subscription_plans
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "system_health_metrics_tenant_isolation" ON system_health_metrics
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "system_metrics_tenant_isolation" ON system_metrics
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "system_notifications_tenant_isolation" ON system_notifications
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "system_settings_tenant_isolation" ON system_settings
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "tenant_addons_tenant_isolation" ON tenant_addons
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "tenant_config_tenant_isolation" ON tenant_config
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "tenant_feature_flags_tenant_isolation" ON tenant_feature_flags
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "tenant_feature_overrides_tenant_isolation" ON tenant_feature_overrides
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "tenant_plans_tenant_isolation" ON tenant_plans
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "tenant_subscription_tenant_isolation" ON tenant_subscription
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "timetable_slots_tenant_isolation" ON timetable_slots
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "timetable_templates_tenant_isolation" ON timetable_templates
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "translations_tenant_isolation" ON translations
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "transport_routes_tenant_isolation" ON transport_routes
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "upgrade_requests_tenant_isolation" ON upgrade_requests
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "usage_counters_tenant_isolation" ON usage_counters
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "usage_events_tenant_isolation" ON usage_events
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "usage_snapshots_daily_tenant_isolation" ON usage_snapshots_daily
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

-- user_invitations_v2: Tenant isolation
CREATE POLICY "user_invitations_v2_tenant_isolation" ON user_invitations_v2
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "user_mfa_tenant_isolation" ON user_mfa
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "user_roles_tenant_isolation" ON user_roles
  FOR ALL USING (
    user_id = auth.uid()
  );

CREATE POLICY "user_sessions_tenant_isolation" ON user_sessions
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "webhook_endpoints_tenant_isolation" ON webhook_endpoints
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "webhook_logs_tenant_isolation" ON webhook_logs
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "whatsapp_settings_tenant_isolation" ON whatsapp_settings
  FOR ALL USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

CREATE POLICY "profiles_tenant_isolation" ON profiles
  FOR SELECT USING (id = auth.uid());

CREATE POLICY "profiles_update_own" ON profiles
  FOR UPDATE USING (id = auth.uid());

-- ============================================================================
-- PERFORMANCE INDEXES
-- ============================================================================

CREATE INDEX idx_activities_tenant_id ON activities(tenant_id);
CREATE INDEX idx_admission_number_formats_tenant_id ON admission_number_formats(tenant_id);
CREATE INDEX idx_analytics_events_tenant_id ON analytics_events(tenant_id);
CREATE INDEX idx_api_keys_tenant_id ON api_keys(tenant_id);
CREATE INDEX idx_assessment_coverage_tenant_id ON assessment_coverage(tenant_id);
CREATE INDEX idx_attendance_records_tenant_id ON attendance_records(tenant_id);
CREATE INDEX idx_attendance_sessions_tenant_id ON attendance_sessions(tenant_id);
CREATE INDEX idx_audit_logs_tenant_id ON audit_logs(tenant_id);
CREATE INDEX idx_automation_workflows_tenant_id ON automation_workflows(tenant_id);
CREATE INDEX idx_backup_logs_tenant_id ON backup_logs(tenant_id);
CREATE INDEX idx_bank_accounts_tenant_id ON bank_accounts(tenant_id);
CREATE INDEX idx_bank_transactions_tenant_id ON bank_transactions(tenant_id);
CREATE INDEX idx_bank_transfers_tenant_id ON bank_transfers(tenant_id);
CREATE INDEX idx_batch_operations_tenant_id ON batch_operations(tenant_id);
CREATE INDEX idx_billing_history_tenant_id ON billing_history(tenant_id);
CREATE INDEX idx_broadcast_logs_tenant_id ON broadcast_logs(tenant_id);
CREATE INDEX idx_calendar_event_attendees_tenant_id ON calendar_event_attendees(tenant_id);
CREATE INDEX idx_calendar_event_reminders_tenant_id ON calendar_event_reminders(tenant_id);
CREATE INDEX idx_calendar_events_tenant_id ON calendar_events(tenant_id);
CREATE INDEX idx_certificate_templates_tenant_id ON certificate_templates(tenant_id);
CREATE INDEX idx_class_sections_tenant_id ON class_sections(tenant_id);
CREATE INDEX idx_clubs_tenant_id ON clubs(tenant_id);
CREATE INDEX idx_communication_permissions_tenant_id ON communication_permissions(tenant_id);
CREATE INDEX idx_communication_quota_usage_tenant_id ON communication_quota_usage(tenant_id);
CREATE INDEX idx_communication_settings_tenant_id ON communication_settings(tenant_id);
CREATE INDEX idx_communication_templates_tenant_id ON communication_templates(tenant_id);
CREATE INDEX idx_communications_tenant_id ON communications(tenant_id);
CREATE INDEX idx_consents_tenant_id ON consents(tenant_id);
CREATE INDEX idx_contract_overrides_tenant_id ON contract_overrides(tenant_id);
CREATE INDEX idx_country_calendar_settings_tenant_id ON country_calendar_settings(tenant_id);
CREATE INDEX idx_departments_tenant_id ON departments(tenant_id);
CREATE INDEX idx_email_settings_tenant_id ON email_settings(tenant_id);
CREATE INDEX idx_enrollment_history_tenant_id ON enrollment_history(tenant_id);
CREATE INDEX idx_entitlement_denials_tenant_id ON entitlement_denials(tenant_id);
CREATE INDEX idx_error_logs_tenant_id ON error_logs(tenant_id);
CREATE INDEX idx_exam_papers_tenant_id ON exam_papers(tenant_id);
CREATE INDEX idx_expense_categories_tenant_id ON expense_categories(tenant_id);
CREATE INDEX idx_expenses_tenant_id ON expenses(tenant_id);
CREATE INDEX idx_fee_profiles_tenant_id ON fee_profiles(tenant_id);
CREATE INDEX idx_fee_structures_tenant_id ON fee_structures(tenant_id);
CREATE INDEX idx_fee_types_tenant_id ON fee_types(tenant_id);
CREATE INDEX idx_fee_waivers_tenant_id ON fee_waivers(tenant_id);
CREATE INDEX idx_grade_distribution_tenant_id ON grade_distribution(tenant_id);
CREATE INDEX idx_grade_scale_definitions_tenant_id ON grade_scale_definitions(tenant_id);
CREATE INDEX idx_grade_scale_settings_tenant_id ON grade_scale_settings(tenant_id);
CREATE INDEX idx_grading_rubrics_tenant_id ON grading_rubrics(tenant_id);
CREATE INDEX idx_grading_systems_tenant_id ON grading_systems(tenant_id);
CREATE INDEX idx_guardians_tenant_id ON guardians(tenant_id);
CREATE INDEX idx_hod_assignments_tenant_id ON hod_assignments(tenant_id);
CREATE INDEX idx_hostel_blocks_tenant_id ON hostel_blocks(tenant_id);
CREATE INDEX idx_households_tenant_id ON households(tenant_id);
CREATE INDEX idx_impersonation_sessions_target_tenant_id ON impersonation_sessions(target_tenant_id);
CREATE INDEX idx_import_audit_log_tenant_id ON import_audit_log(tenant_id);
CREATE INDEX idx_import_history_tenant_id ON import_history(tenant_id);
CREATE INDEX idx_import_idempotency_keys_tenant_id ON import_idempotency_keys(tenant_id);
CREATE INDEX idx_import_locks_tenant_id ON import_locks(tenant_id);
CREATE INDEX idx_institutional_domains_tenant_id ON institutional_domains(tenant_id);
CREATE INDEX idx_integration_logs_tenant_id ON integration_logs(tenant_id);
CREATE INDEX idx_integration_settings_tenant_id ON integration_settings(tenant_id);
CREATE INDEX idx_invoice_templates_tenant_id ON invoice_templates(tenant_id);
CREATE INDEX idx_invoices_tenant_id ON invoices(tenant_id);
CREATE INDEX idx_library_books_tenant_id ON library_books(tenant_id);
CREATE INDEX idx_library_checkouts_tenant_id ON library_checkouts(tenant_id);
CREATE INDEX idx_library_transactions_tenant_id ON library_transactions(tenant_id);
CREATE INDEX idx_message_approvals_tenant_id ON message_approvals(tenant_id);
CREATE INDEX idx_message_channels_tenant_id ON message_channels(tenant_id);
CREATE INDEX idx_message_deliveries_tenant_id ON message_deliveries(tenant_id);
CREATE INDEX idx_message_opt_ins_tenant_id ON message_opt_ins(tenant_id);
CREATE INDEX idx_messages_tenant_id ON messages(tenant_id);
CREATE INDEX idx_mfa_settings_tenant_id ON mfa_settings(tenant_id);
CREATE INDEX idx_mpesa_settings_tenant_id ON mpesa_settings(tenant_id);
CREATE INDEX idx_notification_preferences_tenant_id ON notification_preferences(tenant_id);
CREATE INDEX idx_notification_templates_tenant_id ON notification_templates(tenant_id);
CREATE INDEX idx_notifications_tenant_id ON notifications(tenant_id);
CREATE INDEX idx_offline_packs_tenant_id ON offline_packs(tenant_id);
CREATE INDEX idx_offline_sync_queue_tenant_id ON offline_sync_queue(tenant_id);
CREATE INDEX idx_onboarding_state_tenant_id ON onboarding_state(tenant_id);
CREATE INDEX idx_onboarding_state_user_id ON onboarding_state(user_id);
CREATE INDEX idx_onboarding_state_persona ON onboarding_state(persona);
CREATE INDEX idx_onboarding_state_user_persona ON onboarding_state(user_id, persona);
CREATE INDEX idx_organization_billing_contacts_tenant_id ON organization_billing_contacts(tenant_id);
CREATE INDEX idx_organization_institutions_tenant_id ON organization_institutions(tenant_id);
CREATE INDEX idx_payment_gateways_tenant_id ON payment_gateways(tenant_id);
CREATE INDEX idx_payment_reconciliation_tenant_id ON payment_reconciliation(tenant_id);
CREATE INDEX idx_payment_schedules_tenant_id ON payment_schedules(tenant_id);
CREATE INDEX idx_payment_transactions_tenant_id ON payment_transactions(tenant_id);
CREATE INDEX idx_payment_webhooks_tenant_id ON payment_webhooks(tenant_id);
CREATE INDEX idx_payments_tenant_id ON payments(tenant_id);
CREATE INDEX idx_performance_metrics_tenant_id ON performance_metrics(tenant_id);
CREATE INDEX idx_plan_instances_tenant_id ON plan_instances(tenant_id);
CREATE INDEX idx_principal_invitations_tenant_id ON principal_invitations(tenant_id);
CREATE INDEX idx_principal_transfer_requests_tenant_id ON principal_transfer_requests(tenant_id);
CREATE INDEX idx_rate_limit_log_tenant_id ON rate_limit_log(tenant_id);
CREATE INDEX idx_receipt_templates_tenant_id ON receipt_templates(tenant_id);
CREATE INDEX idx_reminder_schedule_tenant_id ON reminder_schedule(tenant_id);
CREATE INDEX idx_report_templates_tenant_id ON report_templates(tenant_id);
CREATE INDEX idx_role_permissions_tenant_id ON role_permissions(tenant_id);
CREATE INDEX idx_scholarships_tenant_id ON scholarships(tenant_id);
CREATE INDEX idx_schools_tenant_id ON schools(tenant_id);
CREATE INDEX idx_security_audit_log_tenant_id ON security_audit_log(tenant_id);
CREATE INDEX idx_sms_settings_tenant_id ON sms_settings(tenant_id);
CREATE INDEX idx_sso_settings_tenant_id ON sso_settings(tenant_id);
CREATE INDEX idx_staff_documents_tenant_id ON staff_documents(tenant_id);
CREATE INDEX idx_stripe_settings_tenant_id ON stripe_settings(tenant_id);
CREATE INDEX idx_student_attendance_summary_tenant_id ON student_attendance_summary(tenant_id);
CREATE INDEX idx_student_documents_tenant_id ON student_documents(tenant_id);
CREATE INDEX idx_student_transfers_tenant_id ON student_transfers(tenant_id);
CREATE INDEX idx_subscription_addons_tenant_id ON subscription_addons(tenant_id);
CREATE INDEX idx_subscription_assignments_tenant_id ON subscription_assignments(tenant_id);
CREATE INDEX idx_subscription_invoices_tenant_id ON subscription_invoices(tenant_id);
CREATE INDEX idx_subscription_line_items_tenant_id ON subscription_line_items(tenant_id);
CREATE INDEX idx_subscription_plans_tenant_id ON subscription_plans(tenant_id);
CREATE INDEX idx_system_health_metrics_tenant_id ON system_health_metrics(tenant_id);
CREATE INDEX idx_system_metrics_tenant_id ON system_metrics(tenant_id);
CREATE INDEX idx_system_notifications_tenant_id ON system_notifications(tenant_id);
CREATE INDEX idx_system_settings_tenant_id ON system_settings(tenant_id);
CREATE INDEX idx_tenant_addons_tenant_id ON tenant_addons(tenant_id);
CREATE INDEX idx_tenant_config_tenant_id ON tenant_config(tenant_id);
CREATE INDEX idx_tenant_feature_flags_tenant_id ON tenant_feature_flags(tenant_id);
CREATE INDEX idx_tenant_feature_overrides_tenant_id ON tenant_feature_overrides(tenant_id);
CREATE INDEX idx_tenant_plans_tenant_id ON tenant_plans(tenant_id);
CREATE INDEX idx_tenant_subscription_tenant_id ON tenant_subscription(tenant_id);
CREATE INDEX idx_timetable_slots_tenant_id ON timetable_slots(tenant_id);
CREATE INDEX idx_timetable_templates_tenant_id ON timetable_templates(tenant_id);
CREATE INDEX idx_translations_tenant_id ON translations(tenant_id);
CREATE INDEX idx_transport_routes_tenant_id ON transport_routes(tenant_id);
CREATE INDEX idx_upgrade_requests_tenant_id ON upgrade_requests(tenant_id);
CREATE INDEX idx_usage_counters_tenant_id ON usage_counters(tenant_id);
CREATE INDEX idx_usage_events_tenant_id ON usage_events(tenant_id);
CREATE INDEX idx_usage_snapshots_daily_tenant_id ON usage_snapshots_daily(tenant_id);
CREATE INDEX idx_user_invitations_v2_tenant_id ON user_invitations_v2(tenant_id);
CREATE INDEX idx_user_mfa_tenant_id ON user_mfa(tenant_id);
CREATE INDEX idx_user_roles_tenant_id ON user_roles(tenant_id);
CREATE INDEX idx_user_sessions_tenant_id ON user_sessions(tenant_id);
CREATE INDEX idx_webhook_endpoints_tenant_id ON webhook_endpoints(tenant_id);
CREATE INDEX idx_webhook_logs_tenant_id ON webhook_logs(tenant_id);
CREATE INDEX idx_whatsapp_settings_tenant_id ON whatsapp_settings(tenant_id);
CREATE INDEX idx_profiles_tenant_id ON profiles(tenant_id);
CREATE INDEX idx_academic_years_tenant_school ON academic_years(tenant_id, school_id);
CREATE INDEX idx_activities_tenant_school ON activities(tenant_id);
CREATE INDEX idx_admission_number_formats_tenant_school ON admission_number_formats(tenant_id);
CREATE INDEX idx_analytics_events_tenant_school ON analytics_events(tenant_id);
CREATE INDEX idx_api_keys_tenant_school ON api_keys(tenant_id);
CREATE INDEX idx_assessment_coverage_tenant_school ON assessment_coverage(tenant_id);
CREATE INDEX idx_attendance_records_tenant_school ON attendance_records(tenant_id);
CREATE INDEX idx_attendance_sessions_tenant_school ON attendance_sessions(tenant_id, school_id);
CREATE INDEX idx_audit_logs_tenant_school ON audit_logs(tenant_id);
CREATE INDEX idx_automation_workflows_tenant_school ON automation_workflows(tenant_id);
CREATE INDEX idx_backup_logs_tenant_school ON backup_logs(tenant_id);
CREATE INDEX idx_bank_accounts_tenant_school ON bank_accounts(tenant_id);
CREATE INDEX idx_bank_transactions_tenant_school ON bank_transactions(tenant_id);
CREATE INDEX idx_bank_transfers_tenant_school ON bank_transfers(tenant_id);
CREATE INDEX idx_batch_operations_tenant_school ON batch_operations(tenant_id);
CREATE INDEX idx_billing_history_tenant_school ON billing_history(tenant_id);
CREATE INDEX idx_broadcast_logs_tenant_school ON broadcast_logs(tenant_id);
CREATE INDEX idx_calendar_event_attendees_tenant_school ON calendar_event_attendees(tenant_id);
CREATE INDEX idx_calendar_event_reminders_tenant_school ON calendar_event_reminders(tenant_id);
CREATE INDEX idx_calendar_events_tenant_school ON calendar_events(tenant_id);
CREATE INDEX idx_certificate_templates_tenant_school ON certificate_templates(tenant_id);
CREATE INDEX idx_class_sections_tenant_school ON class_sections(tenant_id, school_id);
CREATE INDEX idx_communication_permissions_tenant_school ON communication_permissions(tenant_id);
CREATE INDEX idx_communication_quota_usage_tenant_school ON communication_quota_usage(tenant_id);
CREATE INDEX idx_communication_settings_tenant_school ON communication_settings(tenant_id);
CREATE INDEX idx_communication_templates_tenant_school ON communication_templates(tenant_id);
CREATE INDEX idx_communications_tenant_school ON communications(tenant_id);
CREATE INDEX idx_consents_tenant_school ON consents(tenant_id);
CREATE INDEX idx_contract_overrides_tenant_school ON contract_overrides(tenant_id);
CREATE INDEX idx_country_calendar_settings_tenant_school ON country_calendar_settings(tenant_id);
CREATE INDEX idx_departments_tenant_school ON departments(tenant_id, school_id);
CREATE INDEX idx_email_settings_tenant_school ON email_settings(tenant_id);
CREATE INDEX idx_enrollment_history_tenant_school ON enrollment_history(tenant_id);
CREATE INDEX idx_entitlement_denials_tenant_school ON entitlement_denials(tenant_id);
CREATE INDEX idx_error_logs_tenant_school ON error_logs(tenant_id);
CREATE INDEX idx_exam_papers_tenant_school ON exam_papers(tenant_id);
CREATE INDEX idx_expense_categories_tenant_school ON expense_categories(tenant_id);
CREATE INDEX idx_expenses_tenant_school ON expenses(tenant_id, school_id);
CREATE INDEX idx_fee_structures_tenant_school ON fee_structures(tenant_id, school_id);
CREATE INDEX idx_fee_types_tenant_school ON fee_types(tenant_id, school_id);
CREATE INDEX idx_fee_waivers_tenant_school ON fee_waivers(tenant_id);
CREATE INDEX idx_grade_distribution_tenant_school ON grade_distribution(tenant_id);
CREATE INDEX idx_grade_scale_definitions_tenant_school ON grade_scale_definitions(tenant_id, school_id);
CREATE INDEX idx_grade_scale_settings_tenant_school ON grade_scale_settings(tenant_id);
CREATE INDEX idx_grading_rubrics_tenant_school ON grading_rubrics(tenant_id);
CREATE INDEX idx_grading_systems_tenant_school ON grading_systems(tenant_id, school_id);
CREATE INDEX idx_guardians_tenant_school ON guardians(tenant_id);
CREATE INDEX idx_hod_assignments_tenant_school ON hod_assignments(tenant_id, school_id);
CREATE INDEX idx_impersonation_sessions_target_tenant_user ON impersonation_sessions(target_tenant_id, target_user_id);
CREATE INDEX idx_import_idempotency_keys_tenant_school ON import_idempotency_keys(tenant_id);
CREATE INDEX idx_import_locks_tenant_school ON import_locks(tenant_id);
CREATE INDEX idx_integration_logs_tenant_school ON integration_logs(tenant_id);
CREATE INDEX idx_integration_settings_tenant_school ON integration_settings(tenant_id);
CREATE INDEX idx_invoice_templates_tenant_school ON invoice_templates(tenant_id);
CREATE INDEX idx_library_checkouts_tenant_school ON library_checkouts(tenant_id);
CREATE INDEX idx_library_transactions_tenant_school ON library_transactions(tenant_id);
CREATE INDEX idx_message_approvals_tenant_school ON message_approvals(tenant_id);
CREATE INDEX idx_message_channels_tenant_school ON message_channels(tenant_id);
CREATE INDEX idx_message_deliveries_tenant_school ON message_deliveries(tenant_id);
CREATE INDEX idx_message_opt_ins_tenant_school ON message_opt_ins(tenant_id);
CREATE INDEX idx_messages_tenant_school ON messages(tenant_id);
CREATE INDEX idx_mfa_settings_tenant_school ON mfa_settings(tenant_id);
CREATE INDEX idx_mpesa_settings_tenant_school ON mpesa_settings(tenant_id);
CREATE INDEX idx_notification_preferences_tenant_school ON notification_preferences(tenant_id);
CREATE INDEX idx_notification_templates_tenant_school ON notification_templates(tenant_id);
CREATE INDEX idx_notifications_tenant_school ON notifications(tenant_id);
CREATE INDEX idx_offline_packs_tenant_school ON offline_packs(tenant_id);
CREATE INDEX idx_offline_sync_queue_tenant_school ON offline_sync_queue(tenant_id);
CREATE INDEX idx_onboarding_state_tenant_school ON onboarding_state(tenant_id);
CREATE INDEX idx_organization_billing_contacts_tenant_school ON organization_billing_contacts(tenant_id);
CREATE INDEX idx_organization_institutions_tenant_school ON organization_institutions(tenant_id);
CREATE INDEX idx_payment_gateways_tenant_school ON payment_gateways(tenant_id);
CREATE INDEX idx_payment_reconciliation_tenant_school ON payment_reconciliation(tenant_id);
CREATE INDEX idx_payment_schedules_tenant_school ON payment_schedules(tenant_id);
CREATE INDEX idx_payment_transactions_tenant_school ON payment_transactions(tenant_id);
CREATE INDEX idx_payment_webhooks_tenant_school ON payment_webhooks(tenant_id);
CREATE INDEX idx_payments_tenant_school ON payments(tenant_id);
CREATE INDEX idx_performance_metrics_tenant_school ON performance_metrics(tenant_id);
CREATE INDEX idx_plan_instances_tenant_school ON plan_instances(tenant_id);
CREATE INDEX idx_principal_invitations_tenant_school ON principal_invitations(tenant_id);
CREATE INDEX idx_principal_transfer_requests_tenant_school ON principal_transfer_requests(tenant_id);
CREATE INDEX idx_rate_limit_log_tenant_school ON rate_limit_log(tenant_id);
CREATE INDEX idx_receipt_templates_tenant_school ON receipt_templates(tenant_id);
CREATE INDEX idx_reminder_schedule_tenant_school ON reminder_schedule(tenant_id);
CREATE INDEX idx_report_templates_tenant_school ON report_templates(tenant_id);
CREATE INDEX idx_role_permissions_tenant_school ON role_permissions(tenant_id);
CREATE INDEX idx_schools_tenant_school ON schools(tenant_id);
CREATE INDEX idx_security_audit_log_tenant_school ON security_audit_log(tenant_id);
CREATE INDEX idx_sms_settings_tenant_school ON sms_settings(tenant_id);
CREATE INDEX idx_sso_settings_tenant_school ON sso_settings(tenant_id);
CREATE INDEX idx_staff_documents_tenant_school ON staff_documents(tenant_id);
CREATE INDEX idx_stripe_settings_tenant_school ON stripe_settings(tenant_id);
CREATE INDEX idx_student_attendance_summary_tenant_school ON student_attendance_summary(tenant_id);
CREATE INDEX idx_student_documents_tenant_school ON student_documents(tenant_id);
CREATE INDEX idx_student_transfers_tenant_school ON student_transfers(tenant_id);
CREATE INDEX idx_subscription_addons_tenant_school ON subscription_addons(tenant_id);
CREATE INDEX idx_subscription_assignments_tenant_school ON subscription_assignments(tenant_id);
CREATE INDEX idx_subscription_invoices_tenant_school ON subscription_invoices(tenant_id);
CREATE INDEX idx_subscription_line_items_tenant_school ON subscription_line_items(tenant_id);
CREATE INDEX idx_subscription_plans_tenant_school ON subscription_plans(tenant_id);
CREATE INDEX idx_system_health_metrics_tenant_school ON system_health_metrics(tenant_id);
CREATE INDEX idx_system_metrics_tenant_school ON system_metrics(tenant_id);
CREATE INDEX idx_system_notifications_tenant_school ON system_notifications(tenant_id);
CREATE INDEX idx_system_settings_tenant_school ON system_settings(tenant_id);
CREATE INDEX idx_tenant_addons_tenant_school ON tenant_addons(tenant_id);
CREATE INDEX idx_tenant_config_tenant_school ON tenant_config(tenant_id);
CREATE INDEX idx_tenant_feature_flags_tenant_school ON tenant_feature_flags(tenant_id);
CREATE INDEX idx_tenant_feature_overrides_tenant_school ON tenant_feature_overrides(tenant_id);
CREATE INDEX idx_tenant_plans_tenant_school ON tenant_plans(tenant_id);
CREATE INDEX idx_tenant_subscription_tenant_school ON tenant_subscription(tenant_id);
CREATE INDEX idx_timetable_slots_tenant_school ON timetable_slots(tenant_id);
CREATE INDEX idx_timetable_templates_tenant_school ON timetable_templates(tenant_id);
CREATE INDEX idx_translations_tenant_school ON translations(tenant_id);
CREATE INDEX idx_transport_routes_tenant_school ON transport_routes(tenant_id, school_id);
CREATE INDEX idx_upgrade_requests_tenant_school ON upgrade_requests(tenant_id);
CREATE INDEX idx_usage_counters_tenant_school ON usage_counters(tenant_id);
CREATE INDEX idx_usage_events_tenant_school ON usage_events(tenant_id);
CREATE INDEX idx_usage_snapshots_daily_tenant_school ON usage_snapshots_daily(tenant_id);
CREATE INDEX idx_user_invitations_v2_tenant_school ON user_invitations_v2(tenant_id);
CREATE INDEX idx_user_mfa_tenant_school ON user_mfa(tenant_id);
CREATE INDEX idx_user_sessions_tenant_school ON user_sessions(tenant_id);
CREATE INDEX idx_webhook_endpoints_tenant_school ON webhook_endpoints(tenant_id);
CREATE INDEX idx_webhook_logs_tenant_school ON webhook_logs(tenant_id);
CREATE INDEX idx_whatsapp_settings_tenant_school ON whatsapp_settings(tenant_id);
CREATE INDEX idx_profiles_tenant_school ON profiles(tenant_id, school_id);
CREATE INDEX idx_profiles_school_id ON profiles(school_id);
CREATE INDEX idx_students_profile_id ON students(profile_id);
-- REMOVED: CREATE INDEX idx_students_school_id ON students(school_id) (school_id doesn't exist in students);
CREATE INDEX idx_staff_profile_id ON staff(profile_id);
-- REMOVED: CREATE INDEX idx_staff_school_id ON staff(school_id) (school_id doesn't exist in staff);
CREATE INDEX idx_user_roles_user_id ON user_roles(user_id);
CREATE INDEX idx_enrollments_student_id ON enrollments(student_id);
CREATE INDEX idx_enrollments_class_section_id ON enrollments(class_section_id);
CREATE INDEX idx_enrollments_academic_year_id ON enrollments(academic_year_id);
CREATE INDEX idx_attendance_records_student_id ON attendance_records(student_id);
-- REMOVED: CREATE INDEX idx_attendance_records_class_section_id ON attendance_records(class_section_id) (columns don't exist);
-- REMOVED: CREATE INDEX idx_attendance_records_date ON attendance_records(date) (columns don't exist);
CREATE INDEX idx_grades_student_id ON grades(student_id);
CREATE INDEX idx_grades_assessment_id ON grades(assessment_id);
CREATE INDEX idx_invoices_student_id ON invoices(student_id);
CREATE INDEX idx_invoices_status ON invoices(status);
CREATE INDEX idx_payments_invoice_id ON payments(invoice_id);
CREATE INDEX idx_payments_status ON payments(status);
CREATE INDEX idx_messages_sender_id ON messages(sender_id);
CREATE INDEX idx_messages_recipient_ids ON messages(recipient_ids);
CREATE INDEX idx_messages_read ON messages(read);
CREATE INDEX idx_assessments_class_section_id ON assessments(class_section_id);
CREATE INDEX idx_assessments_course_id ON assessments(course_id);
CREATE INDEX idx_assessments_term_id ON assessments(term_id);
CREATE INDEX idx_courses_department_id ON courses(department_id);
CREATE INDEX idx_courses_school_id ON courses(school_id);
-- REMOVED: CREATE INDEX idx_class_sections_class_id ON class_sections(class_id) (columns don't exist);
CREATE INDEX idx_terms_academic_year_id ON terms(academic_year_id);
CREATE INDEX idx_academic_years_school_id ON academic_years(school_id);
CREATE INDEX idx_departments_school_id ON departments(school_id);
CREATE INDEX idx_departments_hod_id ON departments(hod_id);
CREATE INDEX idx_academic_years_created_at ON academic_years(created_at);
CREATE INDEX idx_activities_created_at ON activities(created_at);
CREATE INDEX idx_admission_number_formats_created_at ON admission_number_formats(created_at);
CREATE INDEX idx_analytics_events_created_at ON analytics_events(created_at);
CREATE INDEX idx_api_keys_created_at ON api_keys(created_at);
CREATE INDEX idx_assessment_coverage_created_at ON assessment_coverage(created_at);
CREATE INDEX idx_attendance_records_created_at ON attendance_records(created_at);
CREATE INDEX idx_attendance_sessions_created_at ON attendance_sessions(created_at);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at);
CREATE INDEX idx_automation_workflows_created_at ON automation_workflows(created_at);
CREATE INDEX idx_backup_logs_created_at ON backup_logs(created_at);
CREATE INDEX idx_bank_accounts_created_at ON bank_accounts(created_at);
CREATE INDEX idx_bank_transactions_created_at ON bank_transactions(created_at);
CREATE INDEX idx_bank_transfers_created_at ON bank_transfers(created_at);
CREATE INDEX idx_batch_operations_created_at ON batch_operations(created_at);
CREATE INDEX idx_billing_history_created_at ON billing_history(created_at);
CREATE INDEX idx_broadcast_logs_created_at ON broadcast_logs(created_at);
CREATE INDEX idx_calendar_event_attendees_created_at ON calendar_event_attendees(created_at);
CREATE INDEX idx_calendar_event_reminders_created_at ON calendar_event_reminders(created_at);
CREATE INDEX idx_calendar_events_created_at ON calendar_events(created_at);
CREATE INDEX idx_certificate_templates_created_at ON certificate_templates(created_at);
CREATE INDEX idx_class_sections_created_at ON class_sections(created_at);
CREATE INDEX idx_clubs_created_at ON clubs(created_at);
CREATE INDEX idx_communication_permissions_created_at ON communication_permissions(created_at);
CREATE INDEX idx_communication_quota_usage_created_at ON communication_quota_usage(created_at);
CREATE INDEX idx_communication_settings_created_at ON communication_settings(created_at);
CREATE INDEX idx_communication_templates_created_at ON communication_templates(created_at);
CREATE INDEX idx_communications_created_at ON communications(created_at);
CREATE INDEX idx_consents_created_at ON consents(created_at);
CREATE INDEX idx_contract_overrides_created_at ON contract_overrides(created_at);
CREATE INDEX idx_country_calendar_settings_created_at ON country_calendar_settings(created_at);
CREATE INDEX idx_departments_created_at ON departments(created_at);
CREATE INDEX idx_email_settings_created_at ON email_settings(created_at);
CREATE INDEX idx_email_whitelist_created_at ON email_whitelist(created_at);
CREATE INDEX idx_enrollment_history_created_at ON enrollment_history(created_at);
CREATE INDEX idx_entitlement_denials_created_at ON entitlement_denials(created_at);
CREATE INDEX idx_error_logs_created_at ON error_logs(created_at);
CREATE INDEX idx_exam_papers_created_at ON exam_papers(created_at);
CREATE INDEX idx_expense_categories_created_at ON expense_categories(created_at);
CREATE INDEX idx_expenses_created_at ON expenses(created_at);
CREATE INDEX idx_fee_profiles_created_at ON fee_profiles(created_at);
CREATE INDEX idx_fee_structures_created_at ON fee_structures(created_at);
CREATE INDEX idx_fee_types_created_at ON fee_types(created_at);
CREATE INDEX idx_fee_waivers_created_at ON fee_waivers(created_at);
CREATE INDEX idx_grade_distribution_created_at ON grade_distribution(created_at);
CREATE INDEX idx_grade_scale_definitions_created_at ON grade_scale_definitions(created_at);
CREATE INDEX idx_grade_scale_settings_created_at ON grade_scale_settings(created_at);
CREATE INDEX idx_grading_rubrics_created_at ON grading_rubrics(created_at);
CREATE INDEX idx_grading_systems_created_at ON grading_systems(created_at);
CREATE INDEX idx_guardians_created_at ON guardians(created_at);
CREATE INDEX idx_hod_assignments_created_at ON hod_assignments(created_at);
CREATE INDEX idx_hostel_blocks_created_at ON hostel_blocks(created_at);
CREATE INDEX idx_households_created_at ON households(created_at);
CREATE INDEX idx_impersonation_sessions_created_at ON impersonation_sessions(created_at);
CREATE INDEX idx_import_audit_log_created_at ON import_audit_log(created_at);
CREATE INDEX idx_import_history_created_at ON import_history(created_at);
CREATE INDEX idx_import_idempotency_keys_created_at ON import_idempotency_keys(created_at);
-- REMOVED: CREATE INDEX idx_import_locks_created_at ON import_locks(created_at) (columns don't exist);
CREATE INDEX idx_institutional_domains_created_at ON institutional_domains(created_at);
CREATE INDEX idx_integration_logs_created_at ON integration_logs(created_at);
CREATE INDEX idx_integration_settings_created_at ON integration_settings(created_at);
CREATE INDEX idx_invoice_templates_created_at ON invoice_templates(created_at);
CREATE INDEX idx_invoices_created_at ON invoices(created_at);
CREATE INDEX idx_library_books_created_at ON library_books(created_at);
CREATE INDEX idx_library_checkouts_created_at ON library_checkouts(created_at);
CREATE INDEX idx_library_transactions_created_at ON library_transactions(created_at);
CREATE INDEX idx_message_approvals_created_at ON message_approvals(created_at);
CREATE INDEX idx_message_channels_created_at ON message_channels(created_at);
CREATE INDEX idx_message_deliveries_created_at ON message_deliveries(created_at);
CREATE INDEX idx_message_opt_ins_created_at ON message_opt_ins(created_at);
CREATE INDEX idx_messages_created_at ON messages(created_at);
CREATE INDEX idx_mfa_settings_created_at ON mfa_settings(created_at);
CREATE INDEX idx_mpesa_settings_created_at ON mpesa_settings(created_at);
CREATE INDEX idx_notification_preferences_created_at ON notification_preferences(created_at);
CREATE INDEX idx_notification_templates_created_at ON notification_templates(created_at);
CREATE INDEX idx_notifications_created_at ON notifications(created_at);
CREATE INDEX idx_offline_packs_created_at ON offline_packs(created_at);
CREATE INDEX idx_offline_sync_queue_created_at ON offline_sync_queue(created_at);
CREATE INDEX idx_onboarding_state_created_at ON onboarding_state(created_at);
CREATE INDEX idx_organization_billing_contacts_created_at ON organization_billing_contacts(created_at);
CREATE INDEX idx_organization_institutions_created_at ON organization_institutions(created_at);
CREATE INDEX idx_payment_gateways_created_at ON payment_gateways(created_at);
CREATE INDEX idx_payment_reconciliation_created_at ON payment_reconciliation(created_at);
CREATE INDEX idx_payment_schedules_created_at ON payment_schedules(created_at);
CREATE INDEX idx_payment_transactions_created_at ON payment_transactions(created_at);
CREATE INDEX idx_payment_webhooks_created_at ON payment_webhooks(created_at);
CREATE INDEX idx_payments_created_at ON payments(created_at);
CREATE INDEX idx_performance_metrics_created_at ON performance_metrics(created_at);
CREATE INDEX idx_plan_instances_created_at ON plan_instances(created_at);
CREATE INDEX idx_principal_invitations_created_at ON principal_invitations(created_at);
CREATE INDEX idx_principal_transfer_requests_created_at ON principal_transfer_requests(created_at);
CREATE INDEX idx_rate_limit_log_created_at ON rate_limit_log(created_at);
CREATE INDEX idx_receipt_templates_created_at ON receipt_templates(created_at);
CREATE INDEX idx_reminder_schedule_created_at ON reminder_schedule(created_at);
CREATE INDEX idx_report_templates_created_at ON report_templates(created_at);
CREATE INDEX idx_role_permissions_created_at ON role_permissions(created_at);
CREATE INDEX idx_scholarships_created_at ON scholarships(created_at);
CREATE INDEX idx_schools_created_at ON schools(created_at);
CREATE INDEX idx_security_audit_log_created_at ON security_audit_log(created_at);
CREATE INDEX idx_sms_settings_created_at ON sms_settings(created_at);
CREATE INDEX idx_sso_settings_created_at ON sso_settings(created_at);
CREATE INDEX idx_staff_documents_created_at ON staff_documents(created_at);
CREATE INDEX idx_stripe_settings_created_at ON stripe_settings(created_at);
CREATE INDEX idx_student_attendance_summary_created_at ON student_attendance_summary(created_at);
CREATE INDEX idx_student_documents_created_at ON student_documents(created_at);
CREATE INDEX idx_student_transfers_created_at ON student_transfers(created_at);
CREATE INDEX idx_subscription_addons_created_at ON subscription_addons(created_at);
CREATE INDEX idx_subscription_assignments_created_at ON subscription_assignments(created_at);
CREATE INDEX idx_subscription_invoices_created_at ON subscription_invoices(created_at);
CREATE INDEX idx_subscription_line_items_created_at ON subscription_line_items(created_at);
CREATE INDEX idx_subscription_plans_created_at ON subscription_plans(created_at);
CREATE INDEX idx_system_health_metrics_created_at ON system_health_metrics(created_at);
CREATE INDEX idx_system_metrics_created_at ON system_metrics(created_at);
CREATE INDEX idx_system_notifications_created_at ON system_notifications(created_at);
CREATE INDEX idx_system_settings_created_at ON system_settings(created_at);
CREATE INDEX idx_tenant_addons_created_at ON tenant_addons(created_at);
CREATE INDEX idx_tenant_config_created_at ON tenant_config(created_at);
CREATE INDEX idx_tenant_feature_flags_created_at ON tenant_feature_flags(created_at);
CREATE INDEX idx_tenant_feature_overrides_created_at ON tenant_feature_overrides(created_at);
CREATE INDEX idx_tenant_plans_created_at ON tenant_plans(created_at);
CREATE INDEX idx_tenant_subscription_created_at ON tenant_subscription(created_at);
CREATE INDEX idx_timetable_slots_created_at ON timetable_slots(created_at);
CREATE INDEX idx_timetable_templates_created_at ON timetable_templates(created_at);
CREATE INDEX idx_translations_created_at ON translations(created_at);
CREATE INDEX idx_transport_routes_created_at ON transport_routes(created_at);
CREATE INDEX idx_upgrade_requests_created_at ON upgrade_requests(created_at);
CREATE INDEX idx_usage_counters_created_at ON usage_counters(created_at);
CREATE INDEX idx_usage_events_created_at ON usage_events(created_at);
CREATE INDEX idx_usage_snapshots_daily_created_at ON usage_snapshots_daily(created_at);
CREATE INDEX idx_user_invitations_v2_created_at ON user_invitations_v2(created_at);
CREATE INDEX idx_user_mfa_created_at ON user_mfa(created_at);
CREATE INDEX idx_user_roles_created_at ON user_roles(created_at);
CREATE INDEX idx_user_sessions_created_at ON user_sessions(created_at);
CREATE INDEX idx_webhook_endpoints_created_at ON webhook_endpoints(created_at);
CREATE INDEX idx_webhook_logs_created_at ON webhook_logs(created_at);
CREATE INDEX idx_whatsapp_settings_created_at ON whatsapp_settings(created_at);
CREATE INDEX idx_profiles_created_at ON profiles(created_at);

-- ============================================================================
-- UNIQUE CONSTRAINTS
-- ============================================================================

ALTER TABLE students ADD CONSTRAINT students_admission_number_unique UNIQUE (admission_number);
ALTER TABLE staff ADD CONSTRAINT staff_employee_id_unique UNIQUE (employee_id);
ALTER TABLE invoices ADD CONSTRAINT invoices_invoice_number_unique UNIQUE (invoice_number);
CREATE UNIQUE INDEX payments_transaction_id_unique ON payments(transaction_id) WHERE transaction_id IS NOT NULL;
ALTER TABLE attendance_records ADD CONSTRAINT attendance_records_unique UNIQUE (student_id, session_id);
ALTER TABLE academic_years ADD CONSTRAINT academic_years_school_name_unique UNIQUE (school_id, name);
ALTER TABLE terms ADD CONSTRAINT terms_academic_year_name_unique UNIQUE (academic_year_id, name);
ALTER TABLE courses ADD CONSTRAINT courses_school_code_unique UNIQUE (school_id, code);
ALTER TABLE class_sections ADD CONSTRAINT class_sections_program_name_unique UNIQUE (program_id, name);
ALTER TABLE onboarding_state ADD CONSTRAINT onboarding_state_user_persona_unique UNIQUE (user_id, persona);

-- ============================================================================
-- CHECK CONSTRAINTS (Data Validation)
-- ============================================================================

ALTER TABLE invoices ADD CONSTRAINT invoices_amount_positive CHECK (total_amount >= 0);
ALTER TABLE invoices ADD CONSTRAINT invoices_paid_not_exceed_total CHECK (paid_amount <= total_amount);
ALTER TABLE payments ADD CONSTRAINT payments_amount_positive CHECK (amount > 0);
ALTER TABLE academic_years ADD CONSTRAINT academic_years_dates_valid CHECK (end_date > start_date);
ALTER TABLE terms ADD CONSTRAINT terms_dates_valid CHECK (end_date > start_date);
-- NOTE: terms_within_academic_year constraint removed - PostgreSQL doesn't allow subqueries in CHECK constraints
-- This validation should be done at the application level or via a trigger
ALTER TABLE grades ADD CONSTRAINT grades_score_valid CHECK (score >= 0);
ALTER TABLE assessments ADD CONSTRAINT assessments_marks_valid CHECK (total_marks > 0 AND passing_marks >= 0 AND passing_marks <= total_marks);


-- Apply updated_at triggers to all tables with updated_at column
CREATE TRIGGER update_accessibility_preferences_updated_at BEFORE UPDATE ON accessibility_preferences
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_admission_number_formats_updated_at BEFORE UPDATE ON admission_number_formats
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_assessment_coverage_updated_at BEFORE UPDATE ON assessment_coverage
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_assessments_updated_at BEFORE UPDATE ON assessments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_attendance_sessions_updated_at BEFORE UPDATE ON attendance_sessions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_automation_workflows_updated_at BEFORE UPDATE ON automation_workflows
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_bank_accounts_updated_at BEFORE UPDATE ON bank_accounts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_bank_transactions_updated_at BEFORE UPDATE ON bank_transactions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_bank_transfers_updated_at BEFORE UPDATE ON bank_transfers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_broadcast_logs_updated_at BEFORE UPDATE ON broadcast_logs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_calendar_event_attendees_updated_at BEFORE UPDATE ON calendar_event_attendees
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_calendar_events_updated_at BEFORE UPDATE ON calendar_events
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_certificate_templates_updated_at BEFORE UPDATE ON certificate_templates
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_clubs_updated_at BEFORE UPDATE ON clubs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_communication_permissions_updated_at BEFORE UPDATE ON communication_permissions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_communication_quota_usage_updated_at BEFORE UPDATE ON communication_quota_usage
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_communication_settings_updated_at BEFORE UPDATE ON communication_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_communication_templates_updated_at BEFORE UPDATE ON communication_templates
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_communications_updated_at BEFORE UPDATE ON communications
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_consents_updated_at BEFORE UPDATE ON consents
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_contract_overrides_updated_at BEFORE UPDATE ON contract_overrides
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_country_calendar_settings_updated_at BEFORE UPDATE ON country_calendar_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_country_presets_updated_at BEFORE UPDATE ON country_presets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_department_presets_updated_at BEFORE UPDATE ON department_presets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_email_settings_updated_at BEFORE UPDATE ON email_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_enrollment_history_updated_at BEFORE UPDATE ON enrollment_history
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_exam_papers_updated_at BEFORE UPDATE ON exam_papers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_expense_categories_updated_at BEFORE UPDATE ON expense_categories
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_expenses_updated_at BEFORE UPDATE ON expenses
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_feature_flags_updated_at BEFORE UPDATE ON feature_flags
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_fee_structures_updated_at BEFORE UPDATE ON fee_structures
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_fee_types_updated_at BEFORE UPDATE ON fee_types
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_fee_waivers_updated_at BEFORE UPDATE ON fee_waivers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_grade_scale_definitions_updated_at BEFORE UPDATE ON grade_scale_definitions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_grading_rubrics_updated_at BEFORE UPDATE ON grading_rubrics
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_grading_systems_updated_at BEFORE UPDATE ON grading_systems
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_guardians_updated_at BEFORE UPDATE ON guardians
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_hostel_blocks_updated_at BEFORE UPDATE ON hostel_blocks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_hostel_rooms_updated_at BEFORE UPDATE ON hostel_rooms
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_households_updated_at BEFORE UPDATE ON households
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_import_history_updated_at BEFORE UPDATE ON import_history
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_integration_settings_updated_at BEFORE UPDATE ON integration_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_invoice_templates_updated_at BEFORE UPDATE ON invoice_templates
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_invoices_updated_at BEFORE UPDATE ON invoices
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_library_books_updated_at BEFORE UPDATE ON library_books
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_library_transactions_updated_at BEFORE UPDATE ON library_transactions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_message_channels_updated_at BEFORE UPDATE ON message_channels
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_message_deliveries_updated_at BEFORE UPDATE ON message_deliveries
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_message_opt_ins_updated_at BEFORE UPDATE ON message_opt_ins
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_messages_updated_at BEFORE UPDATE ON messages
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_mfa_settings_updated_at BEFORE UPDATE ON mfa_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_mpesa_settings_updated_at BEFORE UPDATE ON mpesa_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_notification_preferences_updated_at BEFORE UPDATE ON notification_preferences
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_offline_packs_updated_at BEFORE UPDATE ON offline_packs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_onboarding_state_updated_at BEFORE UPDATE ON onboarding_state
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_organization_billing_contacts_updated_at BEFORE UPDATE ON organization_billing_contacts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_organization_institutions_updated_at BEFORE UPDATE ON organization_institutions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_organizations_updated_at BEFORE UPDATE ON organizations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_payment_gateways_updated_at BEFORE UPDATE ON payment_gateways
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_payment_schedules_updated_at BEFORE UPDATE ON payment_schedules
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_plan_catalog_updated_at BEFORE UPDATE ON plan_catalog
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_plan_definitions_updated_at BEFORE UPDATE ON plan_definitions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_plan_features_updated_at BEFORE UPDATE ON plan_features
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_plan_instances_updated_at BEFORE UPDATE ON plan_instances
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_plan_templates_updated_at BEFORE UPDATE ON plan_templates
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_pricing_tiers_updated_at BEFORE UPDATE ON pricing_tiers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_principal_invitations_updated_at BEFORE UPDATE ON principal_invitations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_principal_transfer_requests_updated_at BEFORE UPDATE ON principal_transfer_requests
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_rate_limit_configs_updated_at BEFORE UPDATE ON rate_limit_configs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_receipt_templates_updated_at BEFORE UPDATE ON receipt_templates
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_report_templates_updated_at BEFORE UPDATE ON report_templates
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_role_permissions_updated_at BEFORE UPDATE ON role_permissions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_scholarships_updated_at BEFORE UPDATE ON scholarships
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_schools_updated_at BEFORE UPDATE ON schools
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_security_settings_updated_at BEFORE UPDATE ON security_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_signup_intents_updated_at BEFORE UPDATE ON signup_intents
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_sms_settings_updated_at BEFORE UPDATE ON sms_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_sso_settings_updated_at BEFORE UPDATE ON sso_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_staff_updated_at BEFORE UPDATE ON staff
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_staff_qualifications_updated_at BEFORE UPDATE ON staff_qualifications
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_stripe_settings_updated_at BEFORE UPDATE ON stripe_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_student_attendance_summary_updated_at BEFORE UPDATE ON student_attendance_summary
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_student_clubs_updated_at BEFORE UPDATE ON student_clubs
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_student_fees_updated_at BEFORE UPDATE ON student_fees
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_student_guardians_updated_at BEFORE UPDATE ON student_guardians
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_student_hostel_updated_at BEFORE UPDATE ON student_hostel
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_student_pin_verification_updated_at BEFORE UPDATE ON student_pin_verification
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_student_scholarships_updated_at BEFORE UPDATE ON student_scholarships
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_student_transfers_updated_at BEFORE UPDATE ON student_transfers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_student_transport_updated_at BEFORE UPDATE ON student_transport
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_students_updated_at BEFORE UPDATE ON students
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_subscription_addons_updated_at BEFORE UPDATE ON subscription_addons
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_subscription_assignments_updated_at BEFORE UPDATE ON subscription_assignments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_subscription_invoices_updated_at BEFORE UPDATE ON subscription_invoices
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_subscription_plans_updated_at BEFORE UPDATE ON subscription_plans
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_system_settings_updated_at BEFORE UPDATE ON system_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_tenant_addons_updated_at BEFORE UPDATE ON tenant_addons
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_tenant_config_updated_at BEFORE UPDATE ON tenant_config
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_tenant_feature_flags_updated_at BEFORE UPDATE ON tenant_feature_flags
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_tenant_feature_overrides_updated_at BEFORE UPDATE ON tenant_feature_overrides
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_tenant_plans_updated_at BEFORE UPDATE ON tenant_plans
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_tenant_subscription_updated_at BEFORE UPDATE ON tenant_subscription
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_timetable_templates_updated_at BEFORE UPDATE ON timetable_templates
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_translations_updated_at BEFORE UPDATE ON translations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_transport_routes_updated_at BEFORE UPDATE ON transport_routes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_upgrade_requests_updated_at BEFORE UPDATE ON upgrade_requests
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_usage_counters_updated_at BEFORE UPDATE ON usage_counters
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_accessibility_preferences_updated_at BEFORE UPDATE ON user_accessibility_preferences
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_locale_preferences_updated_at BEFORE UPDATE ON user_locale_preferences
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_mfa_updated_at BEFORE UPDATE ON user_mfa
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_webhook_endpoints_updated_at BEFORE UPDATE ON webhook_endpoints
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_whatsapp_settings_updated_at BEFORE UPDATE ON whatsapp_settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_tenants_updated_at BEFORE UPDATE ON tenants
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- FUNCTIONS & TRIGGERS
-- ============================================================================

-- Function to handle new user creation (creates profile automatically)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email)
  )
  ON CONFLICT (id) DO UPDATE
  SET
    email = EXCLUDED.email,
    full_name = COALESCE(EXCLUDED.full_name, profiles.full_name);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to create profile when auth user is created
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Function to initialize tenant, school, and user role during signup
CREATE OR REPLACE FUNCTION public.initialize_tenant_for_signup(
  p_school_name TEXT,
  p_full_name TEXT,
  p_email TEXT,
  p_country_code TEXT DEFAULT 'KE',
  p_currency TEXT DEFAULT 'KES',
  p_school_type TEXT DEFAULT 'standalone'
)
RETURNS TABLE(tenant_id UUID, school_id UUID) AS $$
DECLARE
  v_user_id UUID;
  v_tenant_id UUID;
  v_school_id UUID;
  result_tenant_id UUID;
  result_school_id UUID;
BEGIN
  -- Get the current user ID
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'User must be authenticated';
  END IF;

  -- Create tenant
  INSERT INTO public.tenants (
    name,
    country_code,
    currency,
    created_at,
    updated_at
  )
  VALUES (
    p_school_name || ' Tenant',
    p_country_code,
    p_currency,
    NOW(),
    NOW()
  )
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_tenant_id;

  -- If tenant already exists (unlikely but handle it), get existing
  IF v_tenant_id IS NULL THEN
    SELECT id INTO v_tenant_id FROM public.tenants
    WHERE name = p_school_name || ' Tenant'
    LIMIT 1;
  END IF;

  -- Create school
  INSERT INTO public.schools (
    tenant_id,
    name,
    level,
    created_at,
    updated_at
  )
  VALUES (
    v_tenant_id,
    p_school_name,
    p_school_type::institution_level,
    NOW(),
    NOW()
  )
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_school_id;

  -- If school already exists, get existing
  IF v_school_id IS NULL THEN
    SELECT s.id INTO v_school_id FROM public.schools s
    WHERE s.tenant_id = v_tenant_id AND s.name = p_school_name
    LIMIT 1;
  END IF;

  -- Update profile with tenant_id and school_id
  UPDATE public.profiles
  SET
    tenant_id = v_tenant_id,
    school_id = v_school_id,
    full_name = COALESCE(public.profiles.full_name, p_full_name),
    updated_at = NOW()
  WHERE public.profiles.id = v_user_id;

  -- Create user_role entry (owner role for school admin signup)
  INSERT INTO public.user_roles (
    user_id,
    tenant_id,
    school_id,
    role,
    created_at
  )
  VALUES (
    v_user_id,
    v_tenant_id,
    v_school_id,
    'owner'::app_role,
    NOW()
  )
  ON CONFLICT ON CONSTRAINT user_roles_user_tenant_school_role_unique DO NOTHING;

  -- Return tenant_id and school_id with explicit aliases matching RETURNS TABLE
  RETURN QUERY SELECT v_tenant_id::UUID AS tenant_id, v_school_id::UUID AS school_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to update updated_at timestamp
-- NOTE: update_updated_at_column() function is defined at the top of this file (after enums)
-- This section is kept for reference but the function is already defined above

-- ============================================================================
-- NOTES
-- ============================================================================
-- This migration includes all 206 tables and 20 enums from types.ts.
--
-- IMPORTANT: Some type mappings may need refinement:
-- - IDs should be UUID (currently may be TEXT in some cases)
-- - Dates should be TIMESTAMPTZ or DATE (currently may be TEXT)
-- - Foreign key relationships need to be extracted from Relationships array
--
-- For complete schema with all constraints, indexes, and RLS policies:
-- 1. Use: supabase db pull (if you have remote database access)
-- 2. Or: Manually enhance this migration based on docs/DATABASE-SCHEMA.md
-- ============================================================================







