-- Advanced Payment Features Database Schema
-- Payment plans, installments, multi-currency, and refunds

-- Payment plans table
CREATE TABLE IF NOT EXISTS public.payment_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  invoice_id UUID REFERENCES public.invoices(id) ON DELETE SET NULL,
  
  total_amount DECIMAL(10,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  installments_count INT NOT NULL CHECK (installments_count > 0),
  frequency TEXT NOT NULL CHECK (frequency IN ('weekly', 'biweekly', 'monthly', 'termly', 'quarterly')),
  
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'defaulted', 'cancelled')),
  
  late_fee_percentage DECIMAL(5,2) DEFAULT 0,
  early_payment_discount DECIMAL(5,2) DEFAULT 0,
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  
  CONSTRAINT payment_plans_dates_check CHECK (end_date > start_date)
);

-- Payment installments table
CREATE TABLE IF NOT EXISTS public.payment_installments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_plan_id UUID NOT NULL REFERENCES public.payment_plans(id) ON DELETE CASCADE,
  
  installment_number INT NOT NULL,
  due_date DATE NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  paid_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'partial', 'overdue', 'waived')),
  paid_date DATE,
  payment_id UUID REFERENCES public.payments(id) ON DELETE SET NULL,
  
  late_fee DECIMAL(10,2) DEFAULT 0,
  discount DECIMAL(10,2) DEFAULT 0,
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  UNIQUE (payment_plan_id, installment_number)
);

-- Refunds table
CREATE TABLE IF NOT EXISTS public.refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  payment_id UUID NOT NULL REFERENCES public.payments(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  
  amount DECIMAL(10,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  reason TEXT,
  refund_method TEXT CHECK (refund_method IN ('original', 'bank_transfer', 'cash', 'credit_note')),
  
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'processing', 'completed', 'rejected')),
  
  requested_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  processed_date TIMESTAMPTZ,
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Credit notes table
CREATE TABLE IF NOT EXISTS public.credit_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  refund_id UUID REFERENCES public.refunds(id) ON DELETE SET NULL,
  
  amount DECIMAL(10,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  remaining_balance DECIMAL(10,2) NOT NULL,
  
  reason TEXT,
  notes TEXT,
  
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'fully_used', 'expired', 'cancelled')),
  expires_at DATE,
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

-- Credit note applications (when credit is applied to invoices)
CREATE TABLE IF NOT EXISTS public.credit_note_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  credit_note_id UUID NOT NULL REFERENCES public.credit_notes(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  
  amount_applied DECIMAL(10,2) NOT NULL,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  applied_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

-- Currency exchange rates table
CREATE TABLE IF NOT EXISTS public.currency_rates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_currency TEXT NOT NULL,
  to_currency TEXT NOT NULL,
  rate DECIMAL(10,6) NOT NULL,
  effective_date DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  UNIQUE (from_currency, to_currency, effective_date)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_payment_plans_tenant ON public.payment_plans(tenant_id);
CREATE INDEX IF NOT EXISTS idx_payment_plans_student ON public.payment_plans(student_id);
CREATE INDEX IF NOT EXISTS idx_payment_plans_status ON public.payment_plans(status);

CREATE INDEX IF NOT EXISTS idx_payment_installments_plan ON public.payment_installments(payment_plan_id);
CREATE INDEX IF NOT EXISTS idx_payment_installments_due_date ON public.payment_installments(due_date) WHERE status != 'paid';
CREATE INDEX IF NOT EXISTS idx_payment_installments_status ON public.payment_installments(status);

CREATE INDEX IF NOT EXISTS idx_refunds_tenant ON public.refunds(tenant_id);
CREATE INDEX IF NOT EXISTS idx_refunds_student ON public.refunds(student_id);
CREATE INDEX IF NOT EXISTS idx_refunds_status ON public.refunds(status);

CREATE INDEX IF NOT EXISTS idx_credit_notes_tenant ON public.credit_notes(tenant_id);
CREATE INDEX IF NOT EXISTS idx_credit_notes_student ON public.credit_notes(student_id);
CREATE INDEX IF NOT EXISTS idx_credit_notes_status ON public.credit_notes(status) WHERE status = 'active';

-- RLS Policies
ALTER TABLE public.payment_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_installments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_note_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.currency_rates ENABLE ROW LEVEL SECURITY;

-- Payment plans policies
CREATE POLICY "Users can view payment plans in their tenant"
  ON public.payment_plans FOR SELECT
  USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid()));

CREATE POLICY "Finance staff can manage payment plans"
  ON public.payment_plans FOR ALL
  USING (
    auth.uid() IN (
      SELECT user_id FROM public.user_roles
      WHERE tenant_id = payment_plans.tenant_id
      AND role IN ('admin', 'finance', 'owner')
    )
  );

-- Similar policies for other tables
CREATE POLICY "Users can view installments in their tenant"
  ON public.payment_installments FOR SELECT
  USING (
    payment_plan_id IN (
      SELECT id FROM public.payment_plans
      WHERE tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = auth.uid())
    )
  );

-- Triggers
CREATE TRIGGER set_payment_plans_updated_at
  BEFORE UPDATE ON public.payment_plans
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_payment_installments_updated_at
  BEFORE UPDATE ON public.payment_installments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_refunds_updated_at
  BEFORE UPDATE ON public.refunds
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER set_credit_notes_updated_at
  BEFORE UPDATE ON public.credit_notes
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Function to create payment plan with installments
CREATE OR REPLACE FUNCTION public.create_payment_plan_with_installments(
  p_student_id UUID,
  p_total_amount DECIMAL,
  p_installments_count INT,
  p_frequency TEXT,
  p_start_date DATE,
  p_currency TEXT DEFAULT 'USD'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_plan_id UUID;
  v_tenant_id UUID;
  v_installment_amount DECIMAL;
  v_current_date DATE;
  v_days_between INT;
  i INT;
BEGIN
  -- Get tenant_id
  SELECT tenant_id INTO v_tenant_id
  FROM public.profiles
  WHERE id = auth.uid();

  -- Calculate installment amount
  v_installment_amount := p_total_amount / p_installments_count;
  
  -- Calculate days between installments
  v_days_between := CASE p_frequency
    WHEN 'weekly' THEN 7
    WHEN 'biweekly' THEN 14
    WHEN 'monthly' THEN 30
    WHEN 'termly' THEN 90
    WHEN 'quarterly' THEN 90
    ELSE 30
  END;

  -- Create payment plan
  INSERT INTO public.payment_plans (
    tenant_id, student_id, total_amount, currency,
    installments_count, frequency, start_date,
    end_date, created_by
  ) VALUES (
    v_tenant_id, p_student_id, p_total_amount, p_currency,
    p_installments_count, p_frequency, p_start_date,
    p_start_date + (v_days_between * p_installments_count),
    auth.uid()
  )
  RETURNING id INTO v_plan_id;

  -- Create installments
  v_current_date := p_start_date;
  FOR i IN 1..p_installments_count LOOP
    INSERT INTO public.payment_installments (
      payment_plan_id, installment_number, due_date, amount
    ) VALUES (
      v_plan_id, i, v_current_date, v_installment_amount
    );
    
    v_current_date := v_current_date + v_days_between;
  END LOOP;

  RETURN v_plan_id;
END;
$$;

COMMENT ON TABLE public.payment_plans IS 'Payment plans for installment-based fee payments';
COMMENT ON TABLE public.payment_installments IS 'Individual installments for payment plans';
COMMENT ON TABLE public.refunds IS 'Refund requests and processing';
COMMENT ON TABLE public.credit_notes IS 'Credit notes for future invoice applications';


