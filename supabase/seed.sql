-- Comprehensive Seed Data for Local Development
-- This seed file creates test data for all roles and scenarios

-- Insert Test Tenants
INSERT INTO tenants (id, name) VALUES
  ('00000000-0000-0000-0000-000000000001', 'Test School District'),
  ('00000000-0000-0000-0000-000000000002', 'Demo Academy'),
  ('00000000-0000-0000-0000-000000000003', 'Sample High School');

-- Insert Organizations
INSERT INTO organizations (id, name, country_code, currency) VALUES
  ('00000000-0000-0000-0000-000000000010', 'Test Organization', 'KE', 'KES');

-- Insert Schools
INSERT INTO schools (id, tenant_id, name, level, address, phone, email) VALUES
  ('00000000-0000-0000-0000-000000000100', '00000000-0000-0000-0000-000000000001', 'Primary School A', 'primary', '123 Main St', '+254712345678', 'primary@test.com'),
  ('00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000001', 'Secondary School B', 'secondary', '456 Oak Ave', '+254712345679', 'secondary@test.com'),
  ('00000000-0000-0000-0000-000000000102', '00000000-0000-0000-0000-000000000002', 'Demo Primary', 'primary', '789 Elm St', '+254712345680', 'demo@test.com');

-- Insert Plan Catalog
-- NOTE: plan_catalog structure: annual_price, monthly_price, display_name, tier_name, is_active, etc.
INSERT INTO plan_catalog (id, tier_name, display_name, description, monthly_price, annual_price, is_active, sort_order, trial_days) VALUES
  ('00000000-0000-0000-0000-000000000200', 'free', 'Free Plan', 'Basic features for small schools', 0, 0, true, 1, 0),
  ('00000000-0000-0000-0000-000000000201', 'basic', 'Basic Plan', 'Standard features', 50, 500, true, 2, 14),
  ('00000000-0000-0000-0000-000000000202', 'standard', 'Standard Plan', 'Advanced features', 100, 1000, true, 3, 14),
  ('00000000-0000-0000-0000-000000000203', 'enterprise', 'Enterprise Plan', 'All features, unlimited', 500, 5000, true, 4, 30);

-- Insert Tenant Subscriptions
-- NOTE: tenant_subscription requires cancel_at_period_end (BOOLEAN NOT NULL) and dates must be DATE type
INSERT INTO tenant_subscription (id, tenant_id, plan_id, status, current_period_start, current_period_end, cancel_at_period_end) VALUES
  ('00000000-0000-0000-0000-000000000300', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000203', 'active', CURRENT_DATE, CURRENT_DATE + INTERVAL '1 month', false),
  ('00000000-0000-0000-0000-000000000301', '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000202', 'active', CURRENT_DATE, CURRENT_DATE + INTERVAL '1 month', false),
  ('00000000-0000-0000-0000-000000000302', '00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000201', 'active', CURRENT_DATE, CURRENT_DATE + INTERVAL '1 month', false);

-- Insert Country Presets
-- NOTE: country_presets structure: name, currency (JSONB), education (JSONB), formats (JSONB), messaging (JSONB)
INSERT INTO country_presets (id, name, currency, education, formats, messaging) VALUES
  ('00000000-0000-0000-0000-000000000050', 'Kenya',
   '{"code": "KES", "symbol": "KSh", "name": "Kenyan Shilling"}'::jsonb,
   '{"system": "8-4-4", "primary_years": 8, "secondary_years": 4, "terms_per_year": 3}'::jsonb,
   '{"date_format": "DD/MM/YYYY", "time_format": "24h", "number_format": "en-KE"}'::jsonb,
   '{"sms_enabled": true, "whatsapp_enabled": true, "email_enabled": true, "mpesa_enabled": true}'::jsonb),
  ('00000000-0000-0000-0000-000000000051', 'Tanzania',
   '{"code": "TZS", "symbol": "TSh", "name": "Tanzanian Shilling"}'::jsonb,
   '{"system": "7-4-2-3", "primary_years": 7, "secondary_years": 4, "terms_per_year": 3}'::jsonb,
   '{"date_format": "DD/MM/YYYY", "time_format": "24h", "number_format": "en-TZ"}'::jsonb,
   '{"sms_enabled": true, "whatsapp_enabled": true, "email_enabled": true, "mpesa_enabled": false}'::jsonb),
  ('00000000-0000-0000-0000-000000000052', 'Uganda',
   '{"code": "UGX", "symbol": "USh", "name": "Ugandan Shilling"}'::jsonb,
   '{"system": "7-4-2-3", "primary_years": 7, "secondary_years": 4, "terms_per_year": 3}'::jsonb,
   '{"date_format": "DD/MM/YYYY", "time_format": "24h", "number_format": "en-UG"}'::jsonb,
   '{"sms_enabled": true, "whatsapp_enabled": true, "email_enabled": true, "mpesa_enabled": false}'::jsonb),
  ('00000000-0000-0000-0000-000000000053', 'Rwanda',
   '{"code": "RWF", "symbol": "RF", "name": "Rwandan Franc"}'::jsonb,
   '{"system": "6-3-3", "primary_years": 6, "secondary_years": 3, "terms_per_year": 3}'::jsonb,
   '{"date_format": "DD/MM/YYYY", "time_format": "24h", "number_format": "en-RW"}'::jsonb,
   '{"sms_enabled": true, "whatsapp_enabled": true, "email_enabled": true, "mpesa_enabled": false}'::jsonb),
  ('00000000-0000-0000-0000-000000000054', 'Ghana',
   '{"code": "GHS", "symbol": "GH₵", "name": "Ghanaian Cedi"}'::jsonb,
   '{"system": "6-3-3-4", "primary_years": 6, "secondary_years": 3, "terms_per_year": 3}'::jsonb,
   '{"date_format": "DD/MM/YYYY", "time_format": "24h", "number_format": "en-GH"}'::jsonb,
   '{"sms_enabled": true, "whatsapp_enabled": true, "email_enabled": true, "mpesa_enabled": false}'::jsonb),
  ('00000000-0000-0000-0000-000000000055', 'Nigeria',
   '{"code": "NGN", "symbol": "₦", "name": "Nigerian Naira"}'::jsonb,
   '{"system": "6-3-3-4", "primary_years": 6, "secondary_years": 3, "terms_per_year": 3}'::jsonb,
   '{"date_format": "DD/MM/YYYY", "time_format": "24h", "number_format": "en-NG"}'::jsonb,
   '{"sms_enabled": true, "whatsapp_enabled": true, "email_enabled": true, "mpesa_enabled": false}'::jsonb);

-- Insert Feature Flags
-- NOTE: feature_flags structure: key, value (JSONB), description, updated_by, etc.
INSERT INTO feature_flags (key, value, description) VALUES
  ('student_management', '{"enabled": true, "tier": "free"}'::jsonb, 'Student enrollment and management'),
  ('grade_management', '{"enabled": true, "tier": "basic"}'::jsonb, 'Grade entry and tracking'),
  ('advanced_analytics', '{"enabled": true, "tier": "standard"}'::jsonb, 'Advanced reporting and analytics'),
  ('bulk_operations', '{"enabled": true, "tier": "standard"}'::jsonb, 'Bulk import and export'),
  ('api_access', '{"enabled": true, "tier": "enterprise"}'::jsonb, 'API access for integrations');

-- Insert Plan Features
INSERT INTO plan_features (plan_id, feature_key, is_enabled, limit_value) VALUES
  ('00000000-0000-0000-0000-000000000200', 'student_management', true, 50),
  ('00000000-0000-0000-0000-000000000200', 'grade_management', true, NULL),
  ('00000000-0000-0000-0000-000000000201', 'student_management', true, 200),
  ('00000000-0000-0000-0000-000000000201', 'grade_management', true, NULL),
  ('00000000-0000-0000-0000-000000000201', 'advanced_analytics', false, NULL),
  ('00000000-0000-0000-0000-000000000202', 'student_management', true, 1000),
  ('00000000-0000-0000-0000-000000000202', 'grade_management', true, NULL),
  ('00000000-0000-0000-0000-000000000202', 'advanced_analytics', true, NULL),
  ('00000000-0000-0000-0000-000000000202', 'bulk_operations', true, NULL),
  ('00000000-0000-0000-0000-000000000203', 'student_management', true, NULL),
  ('00000000-0000-0000-0000-000000000203', 'grade_management', true, NULL),
  ('00000000-0000-0000-0000-000000000203', 'advanced_analytics', true, NULL),
  ('00000000-0000-0000-0000-000000000203', 'bulk_operations', true, NULL),
  ('00000000-0000-0000-0000-000000000203', 'api_access', true, NULL);

-- Note: Profiles and auth.users are created via the application signup flow
-- For testing, you'll need to create auth users first, then profiles
-- The following are example profile IDs that should match auth.users created via Supabase Auth

-- Example: After creating auth users, insert profiles like this:
-- INSERT INTO profiles (id, tenant_id, school_id, full_name, email, phone) VALUES
--   ('<auth-user-id-1>', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', 'Owner User', 'owner@test.com', '+254712345001'),
--   ('<auth-user-id-2>', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', 'Principal User', 'principal@test.com', '+254712345002'),
--   etc.

-- Insert Academic Years
INSERT INTO academic_years (id, tenant_id, school_id, name, start_date, end_date, is_current) VALUES
  ('00000000-0000-0000-0000-000000000400', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', '2024-2025', '2024-01-01', '2024-12-31', true),
  ('00000000-0000-0000-0000-000000000401', '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000102', '2024-2025', '2024-01-01', '2024-12-31', true);

-- Insert Terms
-- NOTE: terms table does not have tenant_id column in the migration
INSERT INTO terms (id, academic_year_id, name, start_date, end_date, is_current, term_number) VALUES
  ('00000000-0000-0000-0000-000000000500', '00000000-0000-0000-0000-000000000400', 'Term 1', '2024-01-01', '2024-04-30', true, 1),
  ('00000000-0000-0000-0000-000000000501', '00000000-0000-0000-0000-000000000400', 'Term 2', '2024-05-01', '2024-08-31', false, 2),
  ('00000000-0000-0000-0000-000000000502', '00000000-0000-0000-0000-000000000400', 'Term 3', '2024-09-01', '2024-12-31', false, 3);

-- Insert Programs
INSERT INTO programs (id, school_id, name, level, description, duration_years) VALUES
  ('00000000-0000-0000-0000-000000000600', '00000000-0000-0000-0000-000000000100', 'Primary Program', 'primary', 'Primary education program', 8),
  ('00000000-0000-0000-0000-000000000601', '00000000-0000-0000-0000-000000000101', 'Secondary Program', 'secondary', 'Secondary education program', 4);

-- NOTE: There is no "classes" table in the migration - class_sections references programs directly
-- Insert Class Sections (using program_id instead of class_id)
INSERT INTO class_sections (id, tenant_id, school_id, program_id, name, capacity) VALUES
  ('00000000-0000-0000-0000-000000000800', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', '00000000-0000-0000-0000-000000000600', 'Grade 1 A', 30),
  ('00000000-0000-0000-0000-000000000801', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', '00000000-0000-0000-0000-000000000600', 'Grade 1 B', 30),
  ('00000000-0000-0000-0000-000000000802', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', '00000000-0000-0000-0000-000000000600', 'Grade 2 A', 30),
  ('00000000-0000-0000-0000-000000000803', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000601', 'Form 1 A', 40);

-- Insert Departments
INSERT INTO departments (id, tenant_id, school_id, name, code) VALUES
  ('00000000-0000-0000-0000-000000000900', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000101', 'Mathematics', 'MATH'),
  ('00000000-0000-0000-0000-000000000901', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000101', 'Science', 'SCI'),
  ('00000000-0000-0000-0000-000000000902', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000101', 'Languages', 'LANG');

-- Insert Courses
-- NOTE: courses table does not have tenant_id column in the migration
INSERT INTO courses (id, school_id, department_id, name, code, description) VALUES
  ('00000000-0000-0000-0000-000000001000', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000900', 'Mathematics', 'MATH101', 'Basic Mathematics'),
  ('00000000-0000-0000-0000-000000001001', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000901', 'Physics', 'PHY101', 'Basic Physics'),
  ('00000000-0000-0000-0000-000000001002', '00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-000000000902', 'English', 'ENG101', 'English Language');

-- Insert Fee Profiles
INSERT INTO fee_profiles (id, tenant_id, school_id, name, amount, currency, billing_cycle, description, is_active) VALUES
  ('00000000-0000-0000-0000-000000001100', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', 'Tuition Fee', 5000, 'KES', 'monthly', 'Monthly tuition fee', true),
  ('00000000-0000-0000-0000-000000001101', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', 'Library Fee', 500, 'KES', 'yearly', 'Annual library fee', true),
  ('00000000-0000-0000-0000-000000001102', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000101', 'Tuition Fee', 8000, 'KES', 'monthly', 'Monthly tuition fee', true);

-- Note: To create test users with profiles:
-- 1. Use Supabase Auth to create users (via UI or API)
-- 2. Then insert corresponding profiles using the auth user IDs
-- 3. Insert user_roles for each profile
-- 4. Insert students/staff records linked to profiles
-- 5. Insert enrollments, invoices, etc.

-- Example structure (replace <auth-user-id> with actual IDs from auth.users):
/*
-- Profiles (after creating auth users)
INSERT INTO profiles (id, tenant_id, school_id, full_name, email, phone) VALUES
  ('<owner-user-id>', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', 'Test Owner', 'owner@test.com', '+254712345001'),
  ('<principal-user-id>', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', 'Test Principal', 'principal@test.com', '+254712345002'),
  ('<admin-user-id>', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', 'Test Admin', 'admin@test.com', '+254712345003'),
  ('<finance-user-id>', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', 'Test Finance', 'finance@test.com', '+254712345004'),
  ('<teacher-user-id>', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', 'Test Teacher', 'teacher@test.com', '+254712345005'),
  ('<parent-user-id>', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', 'Test Parent', 'parent@test.com', '+254712345006'),
  ('<student-user-id>', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', 'Test Student', 'student@test.com', '+254712345007');

-- User Roles
INSERT INTO user_roles (user_id, role, tenant_id, school_id) VALUES
  ('<owner-user-id>', 'owner', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100'),
  ('<principal-user-id>', 'principal', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100'),
  ('<admin-user-id>', 'admin', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100'),
  ('<finance-user-id>', 'finance', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100'),
  ('<teacher-user-id>', 'teacher', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100'),
  ('<parent-user-id>', 'parent', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100'),
  ('<student-user-id>', 'student', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100');

-- Students
INSERT INTO students (id, tenant_id, profile_id, admission_number, admission_date, status) VALUES
  ('00000000-0000-0000-0000-000000002000', '00000000-0000-0000-0000-000000000001', '<student-user-id>', 'STU2024001', '2024-01-15', 'active');

-- Staff
INSERT INTO staff (id, tenant_id, profile_id, employee_number, hire_date) VALUES
  ('00000000-0000-0000-0000-000000002100', '00000000-0000-0000-0000-000000000001', '<teacher-user-id>', 'EMP001', '2024-01-01');

-- Enrollments
-- NOTE: enrollments.class_section_id is TEXT in migration (not UUID)
INSERT INTO enrollments (id, student_id, class_section_id, academic_year_id, enrollment_date, status) VALUES
  ('00000000-0000-0000-0000-000000002200', '00000000-0000-0000-0000-000000002000', '00000000-0000-0000-0000-000000000800'::text, '00000000-0000-0000-0000-000000000400', '2024-01-15', 'active');

-- Student-Guardian Relationships
-- NOTE: Table is student_guardians (not student_parents), and guardian_id is TEXT
INSERT INTO student_guardians (id, student_id, guardian_id, relationship, is_primary) VALUES
  ('00000000-0000-0000-0000-000000002300', '00000000-0000-0000-0000-000000002000', '<parent-user-id>'::text, 'parent', true);

-- Invoices
-- NOTE: invoices table requires school_id and has invoice_date (TEXT)
INSERT INTO invoices (id, tenant_id, school_id, student_id, invoice_number, invoice_date, total_amount, paid_amount, status, due_date, term_id) VALUES
  ('00000000-0000-0000-0000-000000002400', '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000100', '00000000-0000-0000-0000-000000002000', 'INV-2024-001', '2024-01-15', 5000, 0, 'pending', '2024-02-01', '00000000-0000-0000-0000-000000000500');
*/

-- This seed file provides the foundation data.
-- Complete the seed by creating auth users via the application or Supabase Auth,
-- then uncomment and populate the profile/role/student/staff sections above.

