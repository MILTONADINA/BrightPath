-- Phase 1: Complete SchoolHub Database Schema

-- Core Enums
CREATE TYPE tenant_tier AS ENUM ('free', 'silver', 'gold', 'platinum', 'diamond', 'custom');
CREATE TYPE app_role AS ENUM ('admin', 'principal', 'exam_officer', 'finance', 'teacher', 'student', 'parent');
CREATE TYPE billing_cycle AS ENUM ('weekly', 'monthly', 'yearly');
CREATE TYPE payment_method AS ENUM ('mpesa', 'mtn_momo', 'airtel_money', 'cash', 'card', 'bank_transfer');
CREATE TYPE payment_status AS ENUM ('pending', 'completed', 'failed', 'refunded');
CREATE TYPE invoice_status AS ENUM ('draft', 'pending', 'paid', 'overdue', 'cancelled');
CREATE TYPE assessment_status AS ENUM ('draft', 'published', 'submitted', 'verified', 'released');
CREATE TYPE student_status AS ENUM ('active', 'suspended', 'graduated', 'withdrawn');

-- Tenants & Schools
CREATE TABLE tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  subdomain TEXT UNIQUE,
  tier tenant_tier DEFAULT 'free' NOT NULL,
  billing_cycle billing_cycle DEFAULT 'monthly' NOT NULL,
  country_code TEXT NOT NULL CHECK (country_code IN ('KE', 'NG', 'UG', 'ZA', 'TZ', 'RW', 'GH', 'ET')),
  currency TEXT NOT NULL DEFAULT 'KES',
  active BOOLEAN DEFAULT true,
  trial_ends_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE schools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('primary', 'secondary', 'university', 'mixed')),
  region TEXT,
  address TEXT,
  phone TEXT,
  email TEXT,
  logo_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Profiles (NEVER reference auth.users directly)
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE NOT NULL,
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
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

-- User Roles (Security: Separate table)
CREATE TABLE user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL,
  school_id UUID REFERENCES schools(id),
  assigned_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  UNIQUE(user_id, role, school_id)
);

-- Feature Flags
CREATE TABLE feature_flags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  tier_required tenant_tier NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

INSERT INTO feature_flags (name, tier_required, description) VALUES
('exams', 'free', 'Basic exam and grade management'),
('fees', 'free', 'Fee invoicing and payment tracking'),
('payments.mobile', 'silver', 'Mobile money integrations (M-Pesa, MTN, Airtel)'),
('timetable', 'silver', 'Automated timetable generation'),
('assignments', 'gold', 'Assignment submission and grading'),
('library', 'gold', 'Digital library management'),
('offline', 'gold', 'Offline PWA capabilities'),
('analytics.advanced', 'platinum', 'Advanced analytics and insights'),
('credentials.digital', 'platinum', 'Digital certificates and transcripts'),
('admissions', 'diamond', 'Online admissions management'),
('alumni', 'diamond', 'Alumni tracking and engagement'),
('multi_school', 'diamond', 'Multi-school management'),
('integrations.hub', 'diamond', 'Third-party integrations hub'),
('white_label', 'diamond', 'White-label branding'),
('messaging.whatsapp', 'platinum', 'WhatsApp Business messaging');

-- Academic Structure
CREATE TABLE academic_years (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE NOT NULL,
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_current BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  UNIQUE(school_id, name)
);

CREATE TABLE terms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  academic_year_id UUID REFERENCES academic_years(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  term_number INT NOT NULL CHECK (term_number BETWEEN 1 AND 3),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_current BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE programs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  level TEXT NOT NULL,
  duration_years INT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID REFERENCES programs(id) ON DELETE CASCADE NOT NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  credits INT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE class_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id UUID REFERENCES programs(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  capacity INT CHECK (capacity > 0),
  academic_year_id UUID REFERENCES academic_years(id),
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Students
CREATE TABLE students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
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

CREATE TABLE enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  class_section_id UUID REFERENCES class_sections(id) ON DELETE CASCADE NOT NULL,
  academic_year_id UUID REFERENCES academic_years(id) ON DELETE CASCADE NOT NULL,
  enrollment_date DATE DEFAULT CURRENT_DATE,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'completed', 'withdrawn')),
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  UNIQUE(student_id, class_section_id, academic_year_id)
);

-- Staff
CREATE TABLE staff (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  employee_number TEXT UNIQUE NOT NULL,
  hire_date DATE,
  department TEXT,
  qualification TEXT,
  specialization TEXT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Assessments & Grades
CREATE TABLE assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_section_id UUID REFERENCES class_sections(id) ON DELETE CASCADE NOT NULL,
  course_id UUID REFERENCES courses(id),
  term_id UUID REFERENCES terms(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  assessment_type TEXT NOT NULL CHECK (assessment_type IN ('exam', 'test', 'assignment', 'project', 'practical')),
  date DATE,
  total_marks DECIMAL(5,2) CHECK (total_marks > 0),
  passing_marks DECIMAL(5,2),
  status assessment_status DEFAULT 'draft' NOT NULL,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE grades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID REFERENCES assessments(id) ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  score DECIMAL(5,2) NOT NULL CHECK (score >= 0),
  grade TEXT,
  remarks TEXT,
  submitted_by UUID REFERENCES profiles(id),
  submitted_at TIMESTAMPTZ,
  verified_by UUID REFERENCES profiles(id),
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  UNIQUE(assessment_id, student_id)
);

CREATE TABLE grade_audits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  grade_id UUID REFERENCES grades(id) ON DELETE CASCADE NOT NULL,
  changed_by UUID REFERENCES profiles(id) NOT NULL,
  old_score DECIMAL(5,2),
  new_score DECIMAL(5,2),
  old_grade TEXT,
  new_grade TEXT,
  reason TEXT NOT NULL,
  changed_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Fee Management
CREATE TABLE fee_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE NOT NULL,
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE NOT NULL,
  class_section_id UUID REFERENCES class_sections(id),
  term_id UUID REFERENCES terms(id),
  name TEXT NOT NULL,
  amount DECIMAL(10,2) NOT NULL CHECK (amount >= 0),
  description TEXT,
  is_mandatory BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number TEXT UNIQUE NOT NULL,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  term_id UUID REFERENCES terms(id) ON DELETE CASCADE NOT NULL,
  total_amount DECIMAL(10,2) NOT NULL CHECK (total_amount >= 0),
  paid_amount DECIMAL(10,2) DEFAULT 0 CHECK (paid_amount >= 0),
  due_date DATE,
  status invoice_status DEFAULT 'pending' NOT NULL,
  notes TEXT,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE invoice_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID REFERENCES invoices(id) ON DELETE CASCADE NOT NULL,
  fee_profile_id UUID REFERENCES fee_profiles(id),
  description TEXT NOT NULL,
  amount DECIMAL(10,2) NOT NULL CHECK (amount >= 0),
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_reference TEXT UNIQUE NOT NULL,
  invoice_id UUID REFERENCES invoices(id) ON DELETE CASCADE NOT NULL,
  amount DECIMAL(10,2) NOT NULL CHECK (amount > 0),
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

CREATE TABLE receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_number TEXT UNIQUE NOT NULL,
  payment_id UUID REFERENCES payments(id) ON DELETE CASCADE NOT NULL,
  issued_by UUID REFERENCES profiles(id),
  issued_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Attendance
CREATE TABLE attendance_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_section_id UUID REFERENCES class_sections(id) ON DELETE CASCADE NOT NULL,
  date DATE NOT NULL,
  session_type TEXT CHECK (session_type IN ('morning', 'afternoon', 'lesson')),
  course_id UUID REFERENCES courses(id),
  taken_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  UNIQUE(class_section_id, date, session_type)
);

CREATE TABLE attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID REFERENCES attendance_sessions(id) ON DELETE CASCADE NOT NULL,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('present', 'absent', 'late', 'excused')),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  UNIQUE(session_id, student_id)
);

-- Timetable
CREATE TABLE timetable_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  class_section_id UUID REFERENCES class_sections(id) ON DELETE CASCADE NOT NULL,
  course_id UUID REFERENCES courses(id) ON DELETE CASCADE NOT NULL,
  teacher_id UUID REFERENCES staff(id),
  day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  room TEXT,
  term_id UUID REFERENCES terms(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Notifications
CREATE TABLE notification_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('email', 'sms', 'whatsapp', 'push')),
  subject TEXT,
  body TEXT NOT NULL,
  variables JSONB,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  UNIQUE(tenant_id, name, channel)
);

CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE NOT NULL,
  recipient_id UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  template_id UUID REFERENCES notification_templates(id),
  channel TEXT NOT NULL CHECK (channel IN ('email', 'sms', 'whatsapp', 'push')),
  subject TEXT,
  body TEXT NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed', 'queued')),
  sent_at TIMESTAMPTZ,
  error TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Indexes for performance
CREATE INDEX idx_profiles_tenant ON profiles(tenant_id);
CREATE INDEX idx_profiles_school ON profiles(school_id);
CREATE INDEX idx_students_profile ON students(profile_id);
CREATE INDEX idx_enrollments_student ON enrollments(student_id);
CREATE INDEX idx_enrollments_class ON enrollments(class_section_id);
CREATE INDEX idx_grades_assessment ON grades(assessment_id);
CREATE INDEX idx_grades_student ON grades(student_id);
CREATE INDEX idx_invoices_student ON invoices(student_id);
CREATE INDEX idx_payments_invoice ON payments(invoice_id);
CREATE INDEX idx_payments_status ON payments(status);
CREATE INDEX idx_notifications_recipient ON notifications(recipient_id);
CREATE INDEX idx_notifications_status ON notifications(status);

-- Enable RLS on all tables
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE academic_years ENABLE ROW LEVEL SECURITY;
ALTER TABLE terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE programs ENABLE ROW LEVEL SECURITY;
ALTER TABLE courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE class_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE grades ENABLE ROW LEVEL SECURITY;
ALTER TABLE grade_audits ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE timetable_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Helper function for role checking (SECURITY DEFINER to bypass RLS)
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- Helper function to get user's tenant
CREATE OR REPLACE FUNCTION public.get_user_tenant(_user_id UUID)
RETURNS UUID
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT tenant_id FROM public.profiles WHERE id = _user_id
$$;

-- RLS Policies

-- Profiles: Users can view own profile, admins can view all
CREATE POLICY "Users view own profile" ON profiles
FOR SELECT USING (id = auth.uid());

CREATE POLICY "Admins view all profiles" ON profiles
FOR SELECT USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users update own profile" ON profiles
FOR UPDATE USING (id = auth.uid());

-- Students: Students view own data, teachers/admin view all in their school
CREATE POLICY "Students view own data" ON students
FOR SELECT USING (profile_id = auth.uid());

CREATE POLICY "Staff view students" ON students
FOR SELECT USING (
  public.has_role(auth.uid(), 'teacher') OR 
  public.has_role(auth.uid(), 'admin') OR 
  public.has_role(auth.uid(), 'principal')
);

CREATE POLICY "Staff manage students" ON students
FOR ALL USING (
  public.has_role(auth.uid(), 'admin') OR 
  public.has_role(auth.uid(), 'principal')
);

-- Grades: Students view own grades, teachers manage grades
CREATE POLICY "Students view own grades" ON grades
FOR SELECT USING (
  student_id IN (
    SELECT id FROM students WHERE profile_id = auth.uid()
  )
);

CREATE POLICY "Teachers manage grades" ON grades
FOR ALL USING (
  public.has_role(auth.uid(), 'teacher') OR 
  public.has_role(auth.uid(), 'exam_officer') OR
  public.has_role(auth.uid(), 'admin')
);

-- Invoices: Students/parents view own, finance manages all
CREATE POLICY "Students view own invoices" ON invoices
FOR SELECT USING (
  student_id IN (
    SELECT id FROM students WHERE profile_id = auth.uid()
  )
);

CREATE POLICY "Finance manages invoices" ON invoices
FOR ALL USING (
  public.has_role(auth.uid(), 'finance') OR 
  public.has_role(auth.uid(), 'admin')
);

-- Payments: Users view own, finance manages all
CREATE POLICY "Users view own payments" ON payments
FOR SELECT USING (
  invoice_id IN (
    SELECT id FROM invoices WHERE student_id IN (
      SELECT id FROM students WHERE profile_id = auth.uid()
    )
  )
);

CREATE POLICY "Finance manages payments" ON payments
FOR ALL USING (
  public.has_role(auth.uid(), 'finance') OR 
  public.has_role(auth.uid(), 'admin')
);