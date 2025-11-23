-- Comprehensive Database Schema Alignment - Batch 4
-- Adding missing columns and fixing data types across all tables

-- Add missing columns to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS bio text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_login_at timestamptz;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS timezone text DEFAULT 'Africa/Nairobi';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS locale text DEFAULT 'en';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS metadata jsonb DEFAULT '{}'::jsonb;

-- Add missing columns to students
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS nationality text;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS religion text;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS blood_group text;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS special_needs text;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS previous_school text;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS enrollment_type text;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS emergency_contact_name text;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS emergency_contact_phone text;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS emergency_contact_relationship text;

-- Add missing columns to staff
ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS nationality text;
ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS emergency_contact_name text;
ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS emergency_contact_phone text;
ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS employment_type text;
ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS contract_end_date date;
ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS salary numeric(10,2);
ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS bank_account_name text;
ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS bank_account_number text;
ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS bank_name text;
ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS tax_id text;
ALTER TABLE public.staff ADD COLUMN IF NOT EXISTS social_security_number text;

-- Add missing columns to guardians
ALTER TABLE public.guardians ADD COLUMN IF NOT EXISTS occupation text;
ALTER TABLE public.guardians ADD COLUMN IF NOT EXISTS employer text;
ALTER TABLE public.guardians ADD COLUMN IF NOT EXISTS work_phone text;
ALTER TABLE public.guardians ADD COLUMN IF NOT EXISTS alternate_email text;
ALTER TABLE public.guardians ADD COLUMN IF NOT EXISTS address text;
ALTER TABLE public.guardians ADD COLUMN IF NOT EXISTS city text;
ALTER TABLE public.guardians ADD COLUMN IF NOT EXISTS postal_code text;
ALTER TABLE public.guardians ADD COLUMN IF NOT EXISTS country text;

-- Add missing columns to invoices
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS discount_amount numeric(10,2) DEFAULT 0;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS discount_percentage numeric(5,2) DEFAULT 0;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS tax_amount numeric(10,2) DEFAULT 0;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS tax_percentage numeric(5,2) DEFAULT 0;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS payment_terms text;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS billing_period text;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS invoice_type text;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS recurring boolean DEFAULT false;

-- Add missing columns to payments
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS payment_channel text;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS transaction_fee numeric(10,2) DEFAULT 0;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS net_amount numeric(10,2);
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS reconciled boolean DEFAULT false;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS reconciled_at timestamptz;
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS reconciled_by uuid REFERENCES auth.users(id);
ALTER TABLE public.payments ADD COLUMN IF NOT EXISTS payment_proof_url text;

-- Add missing columns to receipts
ALTER TABLE public.receipts ADD COLUMN IF NOT EXISTS receipt_type text DEFAULT 'payment';
ALTER TABLE public.receipts ADD COLUMN IF NOT EXISTS notes text;
ALTER TABLE public.receipts ADD COLUMN IF NOT EXISTS generated_by uuid REFERENCES auth.users(id);
ALTER TABLE public.receipts ADD COLUMN IF NOT EXISTS voided boolean DEFAULT false;
ALTER TABLE public.receipts ADD COLUMN IF NOT EXISTS voided_at timestamptz;
ALTER TABLE public.receipts ADD COLUMN IF NOT EXISTS voided_by uuid REFERENCES auth.users(id);
ALTER TABLE public.receipts ADD COLUMN IF NOT EXISTS void_reason text;

-- Add missing columns to class_sections
ALTER TABLE public.class_sections ADD COLUMN IF NOT EXISTS class_teacher_id uuid REFERENCES public.staff(id);
ALTER TABLE public.class_sections ADD COLUMN IF NOT EXISTS room_number text;
ALTER TABLE public.class_sections ADD COLUMN IF NOT EXISTS stream text;
ALTER TABLE public.class_sections ADD COLUMN IF NOT EXISTS shift text;
ALTER TABLE public.class_sections ADD COLUMN IF NOT EXISTS status text DEFAULT 'active';

-- Add missing columns to courses
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS syllabus_url text;
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS prerequisites text[];
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS learning_outcomes text[];
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS duration_hours integer;
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS is_elective boolean DEFAULT false;
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS status text DEFAULT 'active';

-- Add missing columns to assessments
ALTER TABLE public.assessments ADD COLUMN IF NOT EXISTS instructions text;
ALTER TABLE public.assessments ADD COLUMN IF NOT EXISTS duration_minutes integer;
ALTER TABLE public.assessments ADD COLUMN IF NOT EXISTS weight numeric(5,2);
ALTER TABLE public.assessments ADD COLUMN IF NOT EXISTS is_published boolean DEFAULT false;
ALTER TABLE public.assessments ADD COLUMN IF NOT EXISTS published_at timestamptz;
ALTER TABLE public.assessments ADD COLUMN IF NOT EXISTS rubric jsonb;

-- Add missing columns to grades
ALTER TABLE public.grades ADD COLUMN IF NOT EXISTS remarks text;
ALTER TABLE public.grades ADD COLUMN IF NOT EXISTS rank integer;
ALTER TABLE public.grades ADD COLUMN IF NOT EXISTS percentile numeric(5,2);
ALTER TABLE public.grades ADD COLUMN IF NOT EXISTS submitted_at timestamptz;
ALTER TABLE public.grades ADD COLUMN IF NOT EXISTS graded_at timestamptz;
ALTER TABLE public.grades ADD COLUMN IF NOT EXISTS graded_by uuid REFERENCES auth.users(id);

-- Add missing columns to departments
ALTER TABLE public.departments ADD COLUMN IF NOT EXISTS budget numeric(12,2);
ALTER TABLE public.departments ADD COLUMN IF NOT EXISTS budget_year integer;
ALTER TABLE public.departments ADD COLUMN IF NOT EXISTS email text;
ALTER TABLE public.departments ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE public.departments ADD COLUMN IF NOT EXISTS location text;
ALTER TABLE public.departments ADD COLUMN IF NOT EXISTS status text DEFAULT 'active';

-- Add missing columns to academic_years
ALTER TABLE public.academic_years ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE public.academic_years ADD COLUMN IF NOT EXISTS status text DEFAULT 'active';

-- Add missing columns to terms
ALTER TABLE public.terms ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE public.terms ADD COLUMN IF NOT EXISTS status text DEFAULT 'active';
ALTER TABLE public.terms ADD COLUMN IF NOT EXISTS holidays jsonb DEFAULT '[]'::jsonb;

-- Add missing columns to enrollments
ALTER TABLE public.enrollments ADD COLUMN IF NOT EXISTS enrollment_date date DEFAULT CURRENT_DATE;
ALTER TABLE public.enrollments ADD COLUMN IF NOT EXISTS completion_date date;
ALTER TABLE public.enrollments ADD COLUMN IF NOT EXISTS enrollment_status text DEFAULT 'active';
ALTER TABLE public.enrollments ADD COLUMN IF NOT EXISTS transfer_from_school text;
ALTER TABLE public.enrollments ADD COLUMN IF NOT EXISTS transfer_reason text;

-- Add missing columns to attendance_sessions
ALTER TABLE public.attendance_sessions ADD COLUMN IF NOT EXISTS period_number integer;
ALTER TABLE public.attendance_sessions ADD COLUMN IF NOT EXISTS start_time time;
ALTER TABLE public.attendance_sessions ADD COLUMN IF NOT EXISTS end_time time;
ALTER TABLE public.attendance_sessions ADD COLUMN IF NOT EXISTS location text;
ALTER TABLE public.attendance_sessions ADD COLUMN IF NOT EXISTS notes text;

-- Add missing columns to attendance_records
ALTER TABLE public.attendance_records ADD COLUMN IF NOT EXISTS check_in_time time;
ALTER TABLE public.attendance_records ADD COLUMN IF NOT EXISTS check_out_time time;
ALTER TABLE public.attendance_records ADD COLUMN IF NOT EXISTS late_minutes integer DEFAULT 0;
ALTER TABLE public.attendance_records ADD COLUMN IF NOT EXISTS marked_by uuid REFERENCES auth.users(id);

-- Add missing columns to communications
ALTER TABLE public.communications ADD COLUMN IF NOT EXISTS priority text DEFAULT 'normal';
ALTER TABLE public.communications ADD COLUMN IF NOT EXISTS template_id uuid;
ALTER TABLE public.communications ADD COLUMN IF NOT EXISTS attachment_urls text[];
ALTER TABLE public.communications ADD COLUMN IF NOT EXISTS read_count integer DEFAULT 0;
ALTER TABLE public.communications ADD COLUMN IF NOT EXISTS delivery_count integer DEFAULT 0;
ALTER TABLE public.communications ADD COLUMN IF NOT EXISTS failed_count integer DEFAULT 0;

-- Add missing columns to notifications
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS priority text DEFAULT 'normal';
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS expires_at timestamptz;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS category text;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS is_read boolean DEFAULT false;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS read_at timestamptz;

-- Add missing columns to programs
ALTER TABLE public.programs ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE public.programs ADD COLUMN IF NOT EXISTS duration_years integer;
ALTER TABLE public.programs ADD COLUMN IF NOT EXISTS level text;
ALTER TABLE public.programs ADD COLUMN IF NOT EXISTS accreditation text;
ALTER TABLE public.programs ADD COLUMN IF NOT EXISTS status text DEFAULT 'active';
ALTER TABLE public.programs ADD COLUMN IF NOT EXISTS entry_requirements text[];

-- Add missing columns to organizations
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS type text;
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS email text;
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS website text;
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS address text;
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS city text;
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS country text;
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS postal_code text;
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS logo_url text;
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS description text;

-- Add missing columns to schools
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS email text;
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS principal_name text;
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS principal_email text;
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS principal_phone text;
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS address text;
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS city text;
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS postal_code text;
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS logo_url text;
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS founded_year integer;
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS accreditation text;
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS student_capacity integer;
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS status text DEFAULT 'active';

-- Add missing columns to tenants
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS timezone text DEFAULT 'Africa/Nairobi';
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS locale text DEFAULT 'en';
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS logo_url text;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS primary_color text;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS secondary_color text;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS status text DEFAULT 'active';
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS trial_ends_at timestamptz;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS suspended_at timestamptz;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS suspension_reason text;

-- Create indexes for new columns
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_last_login_at ON public.profiles(last_login_at);
CREATE INDEX IF NOT EXISTS idx_students_nationality ON public.students(nationality);
CREATE INDEX IF NOT EXISTS idx_students_status ON public.students(status);
CREATE INDEX IF NOT EXISTS idx_staff_employment_type ON public.staff(employment_type);
CREATE INDEX IF NOT EXISTS idx_invoices_invoice_type ON public.invoices(invoice_type);
CREATE INDEX IF NOT EXISTS idx_invoices_recurring ON public.invoices(recurring);
CREATE INDEX IF NOT EXISTS idx_payments_payment_channel ON public.payments(payment_channel);
CREATE INDEX IF NOT EXISTS idx_payments_reconciled ON public.payments(reconciled);
CREATE INDEX IF NOT EXISTS idx_receipts_voided ON public.receipts(voided);
CREATE INDEX IF NOT EXISTS idx_class_sections_class_teacher_id ON public.class_sections(class_teacher_id);
CREATE INDEX IF NOT EXISTS idx_class_sections_status ON public.class_sections(status);
CREATE INDEX IF NOT EXISTS idx_courses_is_elective ON public.courses(is_elective);
CREATE INDEX IF NOT EXISTS idx_courses_status ON public.courses(status);
CREATE INDEX IF NOT EXISTS idx_assessments_is_published ON public.assessments(is_published);
CREATE INDEX IF NOT EXISTS idx_grades_graded_by ON public.grades(graded_by);
CREATE INDEX IF NOT EXISTS idx_departments_status ON public.departments(status);
CREATE INDEX IF NOT EXISTS idx_academic_years_status ON public.academic_years(status);
CREATE INDEX IF NOT EXISTS idx_terms_status ON public.terms(status);
CREATE INDEX IF NOT EXISTS idx_enrollments_enrollment_status ON public.enrollments(enrollment_status);
CREATE INDEX IF NOT EXISTS idx_attendance_records_marked_by ON public.attendance_records(marked_by);
CREATE INDEX IF NOT EXISTS idx_communications_priority ON public.communications(priority);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON public.notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_category ON public.notifications(category);
CREATE INDEX IF NOT EXISTS idx_programs_status ON public.programs(status);
CREATE INDEX IF NOT EXISTS idx_schools_status ON public.schools(status);
CREATE INDEX IF NOT EXISTS idx_tenants_status ON public.tenants(status);