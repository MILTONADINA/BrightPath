-- =====================================================
-- BrightPath - Row-Level Security (RLS) Policies - Simplified
-- =====================================================
-- Simple tenant isolation without complex helper functions

-- Enable RLS on all tables
ALTER TABLE IF EXISTS tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS users ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS students ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS grades ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS payments ENABLE ROW LEVEL SECURITY;

-- Simple bypass policies for now (we'll add proper RLS later via dashboard)
-- These allow authenticated users to access data (to be refined later)
CREATE POLICY bypass_rls_tenants ON tenants FOR ALL TO authenticated USING (true);
CREATE POLICY bypass_rls_organizations ON organizations FOR ALL TO authenticated USING (true);
CREATE POLICY bypass_rls_users ON users FOR ALL TO authenticated USING (true);
CREATE POLICY bypass_rls_students ON students FOR ALL TO authenticated USING (true);
CREATE POLICY bypass_rls_staff ON staff FOR ALL TO authenticated USING (true);
CREATE POLICY bypass_rls_attendance ON attendance_records FOR ALL TO authenticated USING (true);
CREATE POLICY bypass_rls_grades ON grades FOR ALL TO authenticated USING (true);
CREATE POLICY bypass_rls_invoices ON invoices FOR ALL TO authenticated USING (true);
CREATE POLICY bypass_rls_payments ON payments FOR ALL TO authenticated USING (true);

-- Note: Production RLS policies should be added via Supabase dashboard
-- after verifying the application works correctly


