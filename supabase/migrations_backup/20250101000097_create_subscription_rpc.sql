-- Ensure uuid extension is available
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create Plan Catalog table
CREATE TABLE IF NOT EXISTS public.plan_catalog (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE, -- e.g., 'basic', 'pro'
    display_name TEXT NOT NULL,
    monthly_price_cents INTEGER NOT NULL DEFAULT 0,
    features JSONB DEFAULT '{}'::jsonb,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create Tenant Subscription table
CREATE TABLE IF NOT EXISTS public.tenant_subscription (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id),
    plan_id UUID REFERENCES public.plan_catalog(id),
    status TEXT NOT NULL CHECK (status IN ('active', 'trialing', 'past_due', 'canceled', 'incomplete')),
    current_period_start TIMESTAMPTZ,
    current_period_end TIMESTAMPTZ,
    cancel_at_period_end BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id)
);

-- Create Integrations table
CREATE TABLE IF NOT EXISTS public.integrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id),
    provider TEXT NOT NULL, -- 'google_classroom', 'teams', 'zoom', 'slack', 'google_drive'
    config JSONB DEFAULT '{}'::jsonb, -- Store tokens or settings here (encrypted in real app)
    status TEXT DEFAULT 'inactive' CHECK (status IN ('active', 'inactive', 'error')),
    last_sync_at TIMESTAMPTZ,
    auto_sync BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tenant_id, provider)
);

-- Enable RLS
ALTER TABLE public.plan_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_subscription ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integrations ENABLE ROW LEVEL SECURITY;

-- RLS Policies

-- Plan Catalog: Public read, Admin write
CREATE POLICY "Public read plans" ON public.plan_catalog FOR SELECT USING (true);
CREATE POLICY "Platform Admin manage plans" ON public.plan_catalog FOR ALL 
USING (
    EXISTS (
        SELECT 1 FROM public.user_roles 
        WHERE user_id = auth.uid() AND role = 'platform_admin'
    )
);

-- Tenant Subscription: Tenant read, Admin write
CREATE POLICY "Tenant read own subscription" ON public.tenant_subscription FOR SELECT 
USING (
    tenant_id IN (
        SELECT tenant_id FROM public.user_roles WHERE user_id = auth.uid()
    )
);
CREATE POLICY "Platform Admin manage subscriptions" ON public.tenant_subscription FOR ALL 
USING (
    EXISTS (
        SELECT 1 FROM public.user_roles 
        WHERE user_id = auth.uid() AND role = 'platform_admin'
    )
);
-- Allow Vendor to read all subscriptions for metrics
CREATE POLICY "Vendor read all subscriptions" ON public.tenant_subscription FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM public.user_roles 
        WHERE user_id = auth.uid() AND role = 'vendor'
    )
);

-- Integrations: Tenant full access
CREATE POLICY "Tenant manage integrations" ON public.integrations FOR ALL 
USING (
    tenant_id IN (
        SELECT tenant_id FROM public.user_roles WHERE user_id = auth.uid()
    )
);

-- Create Analytics Metrics table for historical trends
CREATE TABLE IF NOT EXISTS public.analytics_monthly_metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    report_month DATE NOT NULL, -- First day of the month
    total_revenue_cents BIGINT DEFAULT 0,
    total_tenants INTEGER DEFAULT 0,
    active_tenants INTEGER DEFAULT 0,
    churn_rate NUMERIC DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(report_month)
);

-- Enable RLS for Analytics
ALTER TABLE public.analytics_monthly_metrics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Vendor read analytics" ON public.analytics_monthly_metrics FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM public.user_roles 
        WHERE user_id = auth.uid() AND role = 'vendor'
    )
);

-- RPC: get_vendor_metrics
-- Aggregates data for the Vendor Dashboard using real-time and historical data
CREATE OR REPLACE FUNCTION public.get_vendor_metrics()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    current_total_tenants INTEGER;
    current_active_tenants INTEGER;
    current_mrr NUMERIC; -- Monthly recurring revenue in dollars
    previous_mrr NUMERIC;
    calculated_churn_rate NUMERIC;
    calculated_growth_rate NUMERIC;
    plan_breakdown JSONB;
    revenue_trend JSONB;
BEGIN
    -- Check permissions
    IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'vendor') THEN
        RAISE EXCEPTION 'Access denied';
    END IF;

    -- 1. Real-time Current Stats
    SELECT COUNT(*), COUNT(*) FILTER (WHERE status = 'active')
    INTO current_total_tenants, current_active_tenants
    FROM public.tenant_subscription;

    SELECT COALESCE(SUM(pc.monthly_price_cents) / 100.0, 0)
    INTO current_mrr
    FROM public.tenant_subscription ts
    JOIN public.plan_catalog pc ON ts.plan_id = pc.id
    WHERE ts.status = 'active';

    -- 2. Calculate Churn (Real-time: canceled / total)
    IF current_total_tenants > 0 THEN
        calculated_churn_rate := (COUNT(*) FILTER (WHERE status = 'canceled')::NUMERIC / current_total_tenants::NUMERIC) * 100
        FROM public.tenant_subscription;
    ELSE
        calculated_churn_rate := 0;
    END IF;

    -- 3. Historical Data for Trends (Growth & Chart)
    -- Fetch last month's revenue to calculate growth
    SELECT total_revenue_cents / 100.0
    INTO previous_mrr
    FROM public.analytics_monthly_metrics
    WHERE report_month = DATE_TRUNC('month', CURRENT_DATE - INTERVAL '1 month')::DATE;

    IF previous_mrr IS NULL OR previous_mrr = 0 THEN
        calculated_growth_rate := 100; -- Technically infinite growth if starting from 0, cap at 100 or 0
        IF current_mrr = 0 THEN calculated_growth_rate := 0; END IF;
    ELSE
        calculated_growth_rate := ((current_mrr - previous_mrr) / previous_mrr) * 100;
    END IF;

    -- 4. Plan Breakdown (Real-time)
    SELECT jsonb_agg(dataset)
    INTO plan_breakdown
    FROM (
        SELECT 
            pc.name as plan,
            COUNT(*) as count,
            COALESCE(SUM(pc.monthly_price_cents) / 100.0, 0) as revenue
        FROM public.tenant_subscription ts
        JOIN public.plan_catalog pc ON ts.plan_id = pc.id
        GROUP BY pc.name
    ) dataset;

    -- 5. Revenue Trend (Last 6 months from Analytics Table + Current Month)
    WITH monthly_data AS (
        SELECT 
            to_char(report_month, 'Mon') as month,
            total_revenue_cents / 100.0 as revenue,
            report_month
        FROM public.analytics_monthly_metrics
        WHERE report_month >= DATE_TRUNC('month', CURRENT_DATE - INTERVAL '5 months')::DATE
        UNION ALL
        SELECT 
            to_char(CURRENT_DATE, 'Mon') as month,
            current_mrr as revenue,
            DATE_TRUNC('month', CURRENT_DATE)::DATE as report_month
    )
    SELECT jsonb_agg(
        jsonb_build_object('month', month, 'revenue', revenue) ORDER BY report_month
    )
    INTO revenue_trend
    FROM monthly_data;

    RETURN jsonb_build_object(
        'totalTenants', current_total_tenants,
        'activeTenants', current_active_tenants,
        'monthlyRecurringRevenue', current_mrr,
        'churnRate', calculated_churn_rate,
        'growthRate', ROUND(calculated_growth_rate, 1),
        'planBreakdown', COALESCE(plan_breakdown, '[]'::jsonb),
        'revenueByMonth', COALESCE(revenue_trend, '[]'::jsonb)
    );
END;
$$;

-- RPC: get_network_overview
-- Efficiently fetches school list with stats for Owner Dashboard
CREATE OR REPLACE FUNCTION public.get_network_overview(network_org_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    schools_data JSONB;
    network_metrics JSONB;
BEGIN
    -- Determine schools to fetch. 
    -- If network_org_id is the Tenant's "Network Organization", fetch all schools in tenant.
    -- Or if it's just a school ID, maybe just that school?
    -- Assuming network_org_id belongs to a tenant, let's fetch ALL schools for that tenant.
    -- This assumes RLS allows the user to see them.
    
    WITH target_schools AS (
        SELECT o.id, o.name, o.city, o.type, o.is_active, o.created_at
        FROM public.organizations o
        WHERE o.id = network_org_id OR o.parent_organization_id = network_org_id
        -- In a real multi-tenant schema, we'd use tenant_id, but organizations structure is loose here.
        -- We'll strict match ID or Parent ID.
    ),
    school_stats AS (
        SELECT 
            s.id,
            s.name,
            s.city,
            s.type,
            s.is_active,
            s.created_at,
            (SELECT COUNT(*) FROM public.students st WHERE st.school_id = s.id AND st.current_status = 'active') as student_count,
            (SELECT COUNT(*) FROM public.staff st WHERE st.school_id = s.id AND st.employment_status = 'permanent') as staff_count,
            (SELECT p.full_name FROM public.profiles p 
             JOIN public.user_roles ur ON ur.user_id = p.id 
             WHERE ur.school_id = s.id AND ur.role = 'principal' LIMIT 1) as principal_name
        FROM target_schools s
    )
    SELECT jsonb_agg(to_jsonb(ss.*)) INTO schools_data FROM school_stats ss;

    RETURN jsonb_build_object(
        'schools', COALESCE(schools_data, '[]'::jsonb)
    );
END;
$$;
