-- Batch 18: Create missing auxiliary tables

-- Create student_attendance_summary table
CREATE TABLE IF NOT EXISTS public.student_attendance_summary (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  term_id UUID NOT NULL REFERENCES public.terms(id) ON DELETE CASCADE,
  total_days INTEGER DEFAULT 0,
  present_days INTEGER DEFAULT 0,
  absent_days INTEGER DEFAULT 0,
  late_days INTEGER DEFAULT 0,
  excused_days INTEGER DEFAULT 0,
  attendance_rate DECIMAL(5,2),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(student_id, term_id)
);

-- Create grade_distribution table
CREATE TABLE IF NOT EXISTS public.grade_distribution (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  assessment_id UUID NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  grade_letter TEXT NOT NULL,
  student_count INTEGER DEFAULT 0,
  percentage DECIMAL(5,2),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create payment_reconciliation table
CREATE TABLE IF NOT EXISTS public.payment_reconciliation (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  payment_id UUID NOT NULL REFERENCES public.payments(id),
  reconciled_by UUID REFERENCES public.profiles(id),
  reconciled_at TIMESTAMPTZ DEFAULT now(),
  bank_statement_date DATE,
  bank_reference TEXT,
  discrepancy_amount DECIMAL(10,2),
  discrepancy_notes TEXT,
  status TEXT DEFAULT 'matched',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create communication_quota_usage table
CREATE TABLE IF NOT EXISTS public.communication_quota_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  channel TEXT NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  quota_limit INTEGER,
  usage_count INTEGER DEFAULT 0,
  overage_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(tenant_id, channel, period_start)
);

-- Enable RLS
ALTER TABLE public.student_attendance_summary ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grade_distribution ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_reconciliation ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.communication_quota_usage ENABLE ROW LEVEL SECURITY;

-- Create RLS policies
CREATE POLICY "Users view attendance summary in their tenant" ON public.student_attendance_summary
  FOR SELECT USING (tenant_id = get_user_tenant(auth.uid()));

CREATE POLICY "Staff manage attendance summary" ON public.student_attendance_summary
  FOR ALL USING (tenant_id = get_user_tenant(auth.uid()) AND has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users view grade distribution in their tenant" ON public.grade_distribution
  FOR SELECT USING (tenant_id = get_user_tenant(auth.uid()));

CREATE POLICY "Finance view reconciliation" ON public.payment_reconciliation
  FOR SELECT USING (tenant_id = get_user_tenant(auth.uid()));

CREATE POLICY "Finance manage reconciliation" ON public.payment_reconciliation
  FOR ALL USING (tenant_id = get_user_tenant(auth.uid()) AND has_role(auth.uid(), 'finance'::app_role));

CREATE POLICY "Admins view quota usage" ON public.communication_quota_usage
  FOR SELECT USING (tenant_id = get_user_tenant(auth.uid()));

CREATE POLICY "System update quota usage" ON public.communication_quota_usage
  FOR ALL USING (true);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_student_attendance_summary_tenant ON public.student_attendance_summary(tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_attendance_summary_student ON public.student_attendance_summary(student_id);
CREATE INDEX IF NOT EXISTS idx_grade_distribution_tenant ON public.grade_distribution(tenant_id);
CREATE INDEX IF NOT EXISTS idx_grade_distribution_assessment ON public.grade_distribution(assessment_id);
CREATE INDEX IF NOT EXISTS idx_payment_reconciliation_tenant ON public.payment_reconciliation(tenant_id);
CREATE INDEX IF NOT EXISTS idx_payment_reconciliation_payment ON public.payment_reconciliation(payment_id);
CREATE INDEX IF NOT EXISTS idx_communication_quota_usage_tenant ON public.communication_quota_usage(tenant_id);

-- Create triggers
CREATE TRIGGER set_student_attendance_summary_updated_at BEFORE UPDATE ON public.student_attendance_summary
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER set_communication_quota_usage_updated_at BEFORE UPDATE ON public.communication_quota_usage
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();