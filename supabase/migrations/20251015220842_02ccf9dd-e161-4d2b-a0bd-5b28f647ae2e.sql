-- Update plan_templates to support feature levels instead of just boolean
-- Features will now have levels: 'none', 'basic', 'standard', 'advanced'

-- Add a feature_levels table to define what each level means
CREATE TABLE IF NOT EXISTS public.feature_levels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  feature_key text NOT NULL,
  level text NOT NULL CHECK (level IN ('none', 'basic', 'standard', 'advanced')),
  description text,
  capabilities jsonb DEFAULT '[]'::jsonb,
  created_at timestamptz DEFAULT now(),
  UNIQUE(feature_key, level)
);

-- Enable RLS
ALTER TABLE public.feature_levels ENABLE ROW LEVEL SECURITY;

-- Anyone can view feature levels
CREATE POLICY "Anyone can view feature levels"
ON public.feature_levels FOR SELECT
USING (true);

-- Vendors manage feature levels
CREATE POLICY "Vendors manage feature levels"
ON public.feature_levels FOR ALL
USING (has_role(auth.uid(), 'vendor'::app_role));

-- Insert feature level definitions
INSERT INTO public.feature_levels (feature_key, level, description, capabilities) VALUES
-- Student Information System
('core_sis', 'basic', 'Basic SIS', '["student_profiles", "admission_management", "basic_records"]'::jsonb),
('core_sis', 'standard', 'Standard SIS', '["student_profiles", "admission_management", "full_records", "bulk_operations", "reporting"]'::jsonb),
('core_sis', 'advanced', 'Advanced SIS', '["student_profiles", "admission_management", "full_records", "bulk_operations", "advanced_reporting", "analytics", "custom_fields"]'::jsonb),

-- Library Management
('library', 'none', 'No Library', '[]'::jsonb),
('library', 'basic', 'Basic Library', '["catalog_management", "basic_checkout", "search"]'::jsonb),
('library', 'standard', 'Standard Library', '["catalog_management", "checkout_system", "advanced_search", "reservations", "fines"]'::jsonb),
('library', 'advanced', 'Advanced Library', '["full_catalog_management", "automated_checkout", "advanced_search", "reservations", "fines", "inventory_management", "reports", "barcode_scanning", "digital_resources"]'::jsonb),

-- Timetabling
('timetable', 'basic', 'Basic Timetable', '["manual_scheduling", "basic_conflicts"]'::jsonb),
('timetable', 'standard', 'Standard Timetable', '["manual_scheduling", "conflict_detection", "teacher_availability", "room_management"]'::jsonb),
('timetable', 'advanced', 'Advanced Timetable', '["automated_scheduling", "ai_optimization", "conflict_resolution", "teacher_availability", "room_management", "substitute_management", "period_rotation"]'::jsonb),

-- Analytics
('analytics', 'basic', 'Basic Analytics', '["basic_reports", "attendance_stats", "grade_overview"]'::jsonb),
('analytics', 'standard', 'Standard Analytics', '["standard_reports", "attendance_analytics", "grade_analytics", "custom_reports", "exports"]'::jsonb),
('analytics', 'advanced', 'Advanced Analytics', '["comprehensive_reports", "predictive_analytics", "custom_dashboards", "real_time_insights", "ai_recommendations", "data_visualization", "api_access"]'::jsonb),

-- Communication
('communication', 'basic', 'Basic Communication', '["email_notifications", "announcements"]'::jsonb),
('communication', 'standard', 'Standard Communication', '["email_notifications", "sms_basic", "announcements", "direct_messaging"]'::jsonb),
('communication', 'advanced', 'Advanced Communication', '["email_notifications", "sms_unlimited", "whatsapp", "announcements", "direct_messaging", "bulk_messaging", "templates", "scheduling"]'::jsonb),

-- Fees & Billing
('fees_billing', 'none', 'No Billing', '[]'::jsonb),
('fees_billing', 'basic', 'Basic Billing', '["invoice_generation", "payment_tracking", "basic_reports"]'::jsonb),
('fees_billing', 'standard', 'Standard Billing', '["invoice_generation", "payment_tracking", "reports", "reminders", "partial_payments", "receipts"]'::jsonb),
('fees_billing', 'advanced', 'Advanced Billing', '["invoice_generation", "payment_tracking", "advanced_reports", "automated_reminders", "partial_payments", "receipts", "mobile_money", "installments", "financial_forecasting"]'::jsonb),

-- Assessments
('assessments', 'basic', 'Basic Assessments', '["grade_entry", "report_cards"]'::jsonb),
('assessments', 'standard', 'Standard Assessments', '["grade_entry", "report_cards", "gradebook", "progress_tracking", "parent_portal"]'::jsonb),
('assessments', 'advanced', 'Advanced Assessments', '["grade_entry", "report_cards", "gradebook", "progress_tracking", "parent_portal", "online_exams", "automated_grading", "analytics", "pdf_generation"]'::jsonb)

ON CONFLICT (feature_key, level) DO NOTHING;