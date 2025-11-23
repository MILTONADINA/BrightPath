-- Create all missing tables that code references

-- Create grading_systems table
CREATE TABLE IF NOT EXISTS grading_systems (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  is_active BOOLEAN DEFAULT true,
  applies_to TEXT,
  min_pass_percentage NUMERIC DEFAULT 40,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create expense_categories table
CREATE TABLE IF NOT EXISTS expense_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT,
  parent_category_id UUID REFERENCES expense_categories(id),
  is_active BOOLEAN DEFAULT true,
  requires_approval BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create expenses table
CREATE TABLE IF NOT EXISTS expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  category_id UUID REFERENCES expense_categories(id),
  amount NUMERIC NOT NULL,
  description TEXT NOT NULL,
  date DATE NOT NULL,
  receipt_url TEXT,
  payment_method TEXT,
  approved_by UUID REFERENCES profiles(id),
  approved_at TIMESTAMP WITH TIME ZONE,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create payment_schedules table
CREATE TABLE IF NOT EXISTS payment_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  due_date DATE NOT NULL,
  amount NUMERIC NOT NULL,
  paid_amount NUMERIC DEFAULT 0,
  status TEXT DEFAULT 'pending',
  reminder_sent BOOLEAN DEFAULT false,
  reminder_sent_at TIMESTAMP WITH TIME ZONE,
  auto_charge BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create student_transfers table
CREATE TABLE IF NOT EXISTS student_transfers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  from_school_id UUID REFERENCES schools(id),
  to_school_id UUID REFERENCES schools(id),
  transfer_date DATE NOT NULL,
  reason TEXT,
  reason_category TEXT,
  transfer_documents JSONB DEFAULT '[]'::jsonb,
  status TEXT DEFAULT 'pending',
  approved_by UUID REFERENCES profiles(id),
  approved_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create library_books table
CREATE TABLE IF NOT EXISTS library_books (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
  isbn TEXT,
  title TEXT NOT NULL,
  author TEXT,
  publisher TEXT,
  category TEXT,
  total_copies INTEGER DEFAULT 1,
  available_copies INTEGER DEFAULT 1,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create library_checkouts table
CREATE TABLE IF NOT EXISTS library_checkouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  book_id UUID NOT NULL REFERENCES library_books(id) ON DELETE CASCADE,
  student_id UUID REFERENCES students(id) ON DELETE CASCADE,
  staff_id UUID REFERENCES staff(id) ON DELETE CASCADE,
  checkout_date DATE NOT NULL,
  due_date DATE NOT NULL,
  return_date DATE,
  status TEXT DEFAULT 'checked_out',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE grading_systems ENABLE ROW LEVEL SECURITY;
ALTER TABLE expense_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE library_books ENABLE ROW LEVEL SECURITY;
ALTER TABLE library_checkouts ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Staff view in tenant" ON grading_systems FOR SELECT USING (tenant_id = get_user_tenant(auth.uid()));
CREATE POLICY "Admins manage" ON grading_systems FOR ALL USING (tenant_id = get_user_tenant(auth.uid()) AND has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Staff view in tenant" ON expense_categories FOR SELECT USING (tenant_id = get_user_tenant(auth.uid()));
CREATE POLICY "Finance manage" ON expense_categories FOR ALL USING (tenant_id = get_user_tenant(auth.uid()) AND has_role(auth.uid(), 'finance'::app_role));

CREATE POLICY "Staff view in tenant" ON expenses FOR SELECT USING (tenant_id = get_user_tenant(auth.uid()));
CREATE POLICY "Finance manage" ON expenses FOR ALL USING (tenant_id = get_user_tenant(auth.uid()) AND has_role(auth.uid(), 'finance'::app_role));

CREATE POLICY "Users view in tenant" ON payment_schedules FOR SELECT USING (tenant_id = get_user_tenant(auth.uid()));
CREATE POLICY "Finance manage" ON payment_schedules FOR ALL USING (tenant_id = get_user_tenant(auth.uid()) AND has_role(auth.uid(), 'finance'::app_role));

CREATE POLICY "Staff view in tenant" ON student_transfers FOR SELECT USING (tenant_id = get_user_tenant(auth.uid()));
CREATE POLICY "Admins manage" ON student_transfers FOR ALL USING (tenant_id = get_user_tenant(auth.uid()) AND has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users view in tenant" ON library_books FOR SELECT USING (tenant_id = get_user_tenant(auth.uid()));
CREATE POLICY "Staff manage" ON library_books FOR ALL USING (tenant_id = get_user_tenant(auth.uid()) AND has_role(auth.uid(), 'teacher'::app_role));

CREATE POLICY "Users view in tenant" ON library_checkouts FOR SELECT USING (tenant_id = get_user_tenant(auth.uid()));
CREATE POLICY "Staff manage" ON library_checkouts FOR ALL USING (tenant_id = get_user_tenant(auth.uid()) AND has_role(auth.uid(), 'teacher'::app_role));

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_otp_verifications_attempts ON otp_verifications(attempts);
CREATE INDEX IF NOT EXISTS idx_grading_systems_tenant ON grading_systems(tenant_id);
CREATE INDEX IF NOT EXISTS idx_expense_categories_tenant ON expense_categories(tenant_id);
CREATE INDEX IF NOT EXISTS idx_expenses_tenant ON expenses(tenant_id);
CREATE INDEX IF NOT EXISTS idx_payment_schedules_tenant ON payment_schedules(tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_transfers_tenant ON student_transfers(tenant_id);
CREATE INDEX IF NOT EXISTS idx_library_books_tenant ON library_books(tenant_id);
CREATE INDEX IF NOT EXISTS idx_library_checkouts_tenant ON library_checkouts(tenant_id);