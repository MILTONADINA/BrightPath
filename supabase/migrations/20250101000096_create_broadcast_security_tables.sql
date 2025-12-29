-- Broadcast & Communication Tables
CREATE TABLE IF NOT EXISTS public.communication_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    organization_id UUID, -- Optional organization scope
    template_name TEXT NOT NULL,
    template_type TEXT NOT NULL, -- e.g., 'email', 'sms', 'notification'
    subject_template TEXT,
    body_template TEXT NOT NULL,
    variables JSONB, -- List of available variables
    default_channels JSONB, -- Array of strings e.g. ["email", "sms"]
    requires_approval BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    created_by UUID REFERENCES public.users(id),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.broadcast_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    organization_id UUID,
    broadcast_type TEXT NOT NULL, -- 'single_tenant', 'multi_tenant', 'organization_wide'
    template_id UUID REFERENCES public.communication_templates(id),
    subject TEXT,
    content TEXT,
    channels JSONB, -- Array of strings
    recipient_count INTEGER DEFAULT 0,
    sent_count INTEGER DEFAULT 0,
    delivered_count INTEGER DEFAULT 0,
    failed_count INTEGER DEFAULT 0,
    initiated_by UUID REFERENCES public.users(id),
    approved_by UUID REFERENCES public.users(id),
    sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.message_approvals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    message_id UUID REFERENCES public.communication_templates(id), -- Or maybe a pending broadcast ID? Hook says "message_id" linking to unspecified table, let's assume loose relation or generic ID
    requested_by UUID REFERENCES public.users(id),
    reviewer_role TEXT,
    reviewer_id UUID REFERENCES public.users(id),
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    rejection_reason TEXT,
    expires_at TIMESTAMPTZ,
    reviewed_at TIMESTAMPTZ,
    reviewed_by UUID REFERENCES public.users(id),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);


-- Security & Audit Tables
CREATE TABLE IF NOT EXISTS public.security_audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.users(id),
    event_type TEXT NOT NULL,
    severity TEXT CHECK (severity IN ('info', 'warning', 'critical')),
    description TEXT,
    ip_address TEXT,
    metadata JSONB,
    resolved BOOLEAN DEFAULT false,
    resolved_by UUID REFERENCES public.users(id),
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_security_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    two_factor_enabled BOOLEAN DEFAULT false,
    two_factor_method TEXT CHECK (two_factor_method IN ('sms', 'email', 'authenticator')),
    two_factor_phone TEXT,
    backup_codes JSONB,
    otp_channels JSONB,
    session_timeout_minutes INTEGER DEFAULT 30,
    auto_logout_enabled BOOLEAN DEFAULT true,
    remember_device_enabled BOOLEAN DEFAULT true,
    profile_visibility TEXT DEFAULT 'school' CHECK (profile_visibility IN ('private', 'school', 'public')),
    data_sharing_enabled BOOLEAN DEFAULT false,
    analytics_tracking_enabled BOOLEAN DEFAULT true,
    login_alerts_enabled BOOLEAN DEFAULT true,
    password_change_alerts_enabled BOOLEAN DEFAULT true,
    security_alerts_enabled BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(user_id, tenant_id)
);

-- RLS
ALTER TABLE public.communication_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.broadcast_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.message_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_security_settings ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Staff view templates" ON public.communication_templates FOR SELECT USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);
CREATE POLICY "Staff manage templates" ON public.communication_templates FOR ALL USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

CREATE POLICY "Staff view logs" ON public.broadcast_logs FOR SELECT USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);
CREATE POLICY "Staff manage logs" ON public.broadcast_logs FOR ALL USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

CREATE POLICY "Staff view approvals" ON public.message_approvals FOR SELECT USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);
CREATE POLICY "Staff manage approvals" ON public.message_approvals FOR ALL USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

CREATE POLICY "Staff view audit logs" ON public.security_audit_log FOR SELECT USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);
CREATE POLICY "Staff manage audit logs" ON public.security_audit_log FOR ALL USING (tenant_id = (select auth.jwt() -> 'app_metadata' ->> 'tenant_id')::uuid);

CREATE POLICY "Users view own settings" ON public.user_security_settings FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users manage own settings" ON public.user_security_settings FOR ALL USING (auth.uid() = user_id);
