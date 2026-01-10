-- Final Schema Alignment Migration
-- Purpose: Complete all remaining missing tables
-- Date: 2026-01-03

-- ============================================================================
-- PAYMENT GATEWAY TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.payment_gateways (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    provider TEXT NOT NULL, -- 'mpesa', 'stripe', 'paypal', 'flutterwave'
    environment TEXT DEFAULT 'sandbox' CHECK (environment IN ('sandbox', 'production')),
    config_encrypted TEXT, -- encrypted API keys
    is_active BOOLEAN DEFAULT false,
    is_default BOOLEAN DEFAULT false,
    supported_currencies TEXT[] DEFAULT ARRAY['KES'],
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.payment_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    gateway_id UUID REFERENCES public.payment_gateways(id),
    transaction_ref TEXT NOT NULL,
    external_ref TEXT,
    amount NUMERIC(12,2) NOT NULL,
    currency TEXT DEFAULT 'KES',
    type TEXT NOT NULL CHECK (type IN ('payment', 'refund', 'reversal')),
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'cancelled')),
    metadata JSONB DEFAULT '{}',
    error_message TEXT,
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.stripe_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    environment TEXT DEFAULT 'test' CHECK (environment IN ('test', 'live')),
    publishable_key TEXT,
    secret_key_encrypted TEXT,
    webhook_secret_encrypted TEXT,
    is_active BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================================
-- SMS/MESSAGING TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.sms_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    provider TEXT NOT NULL, -- 'africastalking', 'twilio', 'nexmo'
    api_key_encrypted TEXT,
    sender_id TEXT,
    is_active BOOLEAN DEFAULT false,
    daily_limit INTEGER DEFAULT 1000,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sms_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    category TEXT, -- 'fees', 'attendance', 'grades', 'general'
    content TEXT NOT NULL,
    variables TEXT[], -- e.g., ['{{student_name}}', '{{amount}}']
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sms_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    template_id UUID REFERENCES public.sms_templates(id),
    recipient_phone TEXT NOT NULL,
    content TEXT NOT NULL,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'delivered', 'failed')),
    provider_message_id TEXT,
    error_message TEXT,
    sent_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================================
-- TENANT CONFIGURATION TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.tenant_config (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    config_key TEXT NOT NULL,
    config_value JSONB NOT NULL,
    description TEXT,
    is_sensitive BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(tenant_id, config_key)
);

CREATE TABLE IF NOT EXISTS public.tenant_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    setting_category TEXT NOT NULL, -- 'general', 'academic', 'financial', 'communication'
    settings JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(tenant_id, setting_category)
);

CREATE TABLE IF NOT EXISTS public.tenant_security_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    require_mfa BOOLEAN DEFAULT false,
    password_min_length INTEGER DEFAULT 8,
    password_require_special BOOLEAN DEFAULT true,
    session_timeout_minutes INTEGER DEFAULT 480,
    max_login_attempts INTEGER DEFAULT 5,
    lockout_duration_minutes INTEGER DEFAULT 30,
    ip_whitelist TEXT[],
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tenant_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    plan_id UUID REFERENCES public.subscription_plans(id),
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'cancelled', 'expired', 'trial')),
    started_at TIMESTAMPTZ DEFAULT now(),
    expires_at TIMESTAMPTZ,
    cancelled_at TIMESTAMPTZ,
    addons JSONB DEFAULT '[]',
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================================
-- USER/AUTH TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.user_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    tenant_id UUID REFERENCES public.tenants(id),
    session_token TEXT NOT NULL,
    ip_address INET,
    user_agent TEXT,
    device_info JSONB,
    started_at TIMESTAMPTZ DEFAULT now(),
    last_active_at TIMESTAMPTZ DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL,
    ended_at TIMESTAMPTZ,
    is_active BOOLEAN DEFAULT true
);

CREATE TABLE IF NOT EXISTS public.user_mfa (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    method TEXT NOT NULL CHECK (method IN ('totp', 'sms', 'email')),
    is_enabled BOOLEAN DEFAULT false,
    secret_encrypted TEXT,
    backup_codes_encrypted TEXT,
    verified_at TIMESTAMPTZ,
    last_used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(user_id, method)
);

CREATE TABLE IF NOT EXISTS public.user_mfa_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    require_mfa BOOLEAN DEFAULT false,
    preferred_method TEXT,
    recovery_email TEXT,
    recovery_phone TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(user_id)
);

-- Note: user_engagement_metrics already exists as a view in the database
-- If you need a table, rename or drop the view first
-- CREATE TABLE IF NOT EXISTS public.user_engagement_metrics (
--     id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
--     tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
--     user_id UUID NOT NULL REFERENCES auth.users(id),
--     metric_date DATE NOT NULL,
--     login_count INTEGER DEFAULT 0,
--     page_views INTEGER DEFAULT 0,
--     actions_taken INTEGER DEFAULT 0,
--     session_duration_minutes INTEGER DEFAULT 0,
--     created_at TIMESTAMPTZ DEFAULT now(),
--     UNIQUE(tenant_id, user_id, metric_date)
-- );

-- ============================================================================
-- STAFF MANAGEMENT TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.staff_departments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    staff_id UUID NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
    department_id UUID NOT NULL REFERENCES public.departments(id) ON DELETE CASCADE,
    is_primary BOOLEAN DEFAULT false,
    role_in_dept TEXT, -- 'member', 'coordinator', 'hod'
    joined_at TIMESTAMPTZ DEFAULT now(),
    left_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(staff_id, department_id)
);

CREATE TABLE IF NOT EXISTS public.staff_subject_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    staff_id UUID NOT NULL REFERENCES public.staff(id) ON DELETE CASCADE,
    subject_id UUID NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
    class_id UUID REFERENCES public.classes(id),
    academic_year_id UUID REFERENCES public.academic_years(id),
    is_primary BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(staff_id, subject_id, class_id, academic_year_id)
);

-- ============================================================================
-- STUDENT MANAGEMENT TABLES  
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.student_course_enrollments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    semester_id UUID REFERENCES public.semesters(id),
    enrollment_date DATE DEFAULT CURRENT_DATE,
    status TEXT DEFAULT 'enrolled' CHECK (status IN ('enrolled', 'dropped', 'completed', 'failed', 'withdrawn')),
    grade TEXT,
    credits_earned NUMERIC(4,1),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.student_gpa_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    semester_id UUID REFERENCES public.semesters(id),
    academic_year_id UUID REFERENCES public.academic_years(id),
    semester_gpa NUMERIC(4,3),
    cumulative_gpa NUMERIC(4,3),
    credits_attempted INTEGER DEFAULT 0,
    credits_earned INTEGER DEFAULT 0,
    calculated_at TIMESTAMPTZ DEFAULT now(),
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.student_risk_scores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    risk_category TEXT NOT NULL, -- 'academic', 'attendance', 'behavioral', 'financial', 'overall'
    risk_score INTEGER NOT NULL CHECK (risk_score BETWEEN 0 AND 100),
    risk_level TEXT CHECK (risk_level IN ('low', 'medium', 'high', 'critical')),
    risk_factors JSONB DEFAULT '[]',
    recommendations JSONB DEFAULT '[]',
    calculated_at TIMESTAMPTZ DEFAULT now(),
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.student_welfare_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    record_type TEXT NOT NULL, -- 'counseling', 'home_visit', 'welfare_check', 'intervention'
    record_date DATE NOT NULL,
    summary TEXT NOT NULL,
    details TEXT,
    follow_up_required BOOLEAN DEFAULT false,
    follow_up_date DATE,
    recorded_by UUID REFERENCES auth.users(id),
    is_confidential BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.risk_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    alert_type TEXT NOT NULL, -- 'attendance', 'grades', 'behavior', 'financial', 'welfare'
    severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    title TEXT NOT NULL,
    description TEXT,
    is_acknowledged BOOLEAN DEFAULT false,
    acknowledged_by UUID REFERENCES auth.users(id),
    acknowledged_at TIMESTAMPTZ,
    is_resolved BOOLEAN DEFAULT false,
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================================
-- GRADING/RUBRIC TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.rubric_criteria (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    rubric_id UUID NOT NULL REFERENCES public.grading_rubrics(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    max_points NUMERIC(6,2) NOT NULL,
    weight NUMERIC(5,2) DEFAULT 100,
    order_index INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.rubric_levels (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    criteria_id UUID NOT NULL REFERENCES public.rubric_criteria(id) ON DELETE CASCADE,
    name TEXT NOT NULL, -- e.g., 'Excellent', 'Good', 'Fair', 'Poor'
    description TEXT,
    points NUMERIC(6,2) NOT NULL,
    order_index INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.submission_files (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    submission_id UUID NOT NULL REFERENCES public.assignment_submissions(id) ON DELETE CASCADE,
    file_name TEXT NOT NULL,
    file_path TEXT NOT NULL,
    file_size INTEGER,
    mime_type TEXT,
    uploaded_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.submission_rubric_scores (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    submission_id UUID NOT NULL REFERENCES public.assignment_submissions(id) ON DELETE CASCADE,
    criteria_id UUID NOT NULL REFERENCES public.rubric_criteria(id),
    level_id UUID REFERENCES public.rubric_levels(id),
    points_awarded NUMERIC(6,2),
    feedback TEXT,
    graded_by UUID REFERENCES auth.users(id),
    graded_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================================
-- REPORTING/SCHEDULING TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.report_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    type TEXT NOT NULL, -- 'report_card', 'transcript', 'attendance', 'financial', 'custom'
    template_content TEXT, -- HTML/template markup
    settings JSONB DEFAULT '{}',
    is_active BOOLEAN DEFAULT true,
    created_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.reminder_schedule (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    reminder_type TEXT NOT NULL, -- 'fee_due', 'assignment_due', 'event', 'meeting'
    entity_type TEXT NOT NULL, -- 'invoice', 'assignment', 'event'
    entity_id UUID NOT NULL,
    scheduled_for TIMESTAMPTZ NOT NULL,
    channels TEXT[] DEFAULT ARRAY['app'], -- 'app', 'email', 'sms', 'push'
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'cancelled')),
    sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================================
-- SECURITY/PERMISSIONS TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.security_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES public.tenants(id),
    user_id UUID REFERENCES auth.users(id),
    event_type TEXT NOT NULL, -- 'login', 'logout', 'password_change', 'mfa_enable', 'suspicious_activity'
    severity TEXT DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical')),
    description TEXT,
    ip_address INET,
    user_agent TEXT,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.resource_permissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    role_id UUID REFERENCES public.roles(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    resource_type TEXT NOT NULL, -- 'document', 'report', 'student', 'class'
    resource_id UUID,
    permission TEXT NOT NULL, -- 'view', 'edit', 'delete', 'share', 'admin'
    granted_by UUID REFERENCES auth.users(id),
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now(),
    CHECK (role_id IS NOT NULL OR user_id IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS public.resource_usage_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id),
    resource_type TEXT NOT NULL,
    resource_id UUID,
    action TEXT NOT NULL, -- 'view', 'create', 'update', 'delete', 'export'
    details JSONB DEFAULT '{}',
    ip_address INET,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================================
-- MISCELLANEOUS TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.rooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    room_type TEXT, -- 'classroom', 'lab', 'office', 'meeting', 'auditorium'
    building TEXT,
    floor TEXT,
    capacity INTEGER,
    facilities TEXT[], -- e.g., ['projector', 'whiteboard', 'ac']
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.performance_metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    metric_type TEXT NOT NULL, -- 'page_load', 'api_response', 'query_time'
    metric_name TEXT NOT NULL,
    value NUMERIC NOT NULL,
    unit TEXT, -- 'ms', 'bytes', 'count'
    context JSONB DEFAULT '{}',
    recorded_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.pwa_installations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id),
    device_id TEXT,
    platform TEXT, -- 'android', 'ios', 'windows', 'macos'
    browser TEXT,
    installed_at TIMESTAMPTZ DEFAULT now(),
    last_used_at TIMESTAMPTZ,
    push_subscription JSONB,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.plan_instances (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    plan_definition_id UUID REFERENCES public.plan_definitions(id),
    status TEXT DEFAULT 'active' CHECK (status IN ('active', 'paused', 'cancelled', 'expired')),
    started_at TIMESTAMPTZ DEFAULT now(),
    expires_at TIMESTAMPTZ,
    billing_cycle TEXT DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'annually')),
    next_billing_date DATE,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.pricing_tiers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    description TEXT,
    min_students INTEGER,
    max_students INTEGER,
    price_per_student NUMERIC(10,2),
    base_price NUMERIC(10,2),
    features JSONB DEFAULT '[]',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.principal_transfer_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    from_principal_id UUID NOT NULL REFERENCES auth.users(id),
    to_principal_id UUID NOT NULL REFERENCES auth.users(id),
    reason TEXT NOT NULL,
    effective_date DATE NOT NULL,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'completed')),
    approved_by UUID REFERENCES auth.users(id),
    approved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.program_credit_requirements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    program_id UUID NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE,
    requirement_type TEXT NOT NULL, -- 'core', 'elective', 'general_ed', 'major', 'minor'
    min_credits INTEGER NOT NULL,
    max_credits INTEGER,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================================
-- ENABLE RLS ON ALL NEW TABLES
-- ============================================================================

DO $$
DECLARE
    t TEXT;
    tables TEXT[] := ARRAY[
        'payment_gateways', 'payment_transactions', 'stripe_settings',
        'sms_settings', 'sms_templates', 'sms_messages',
        'tenant_config', 'tenant_settings', 'tenant_security_settings', 'tenant_plans',
        'user_sessions', 'user_mfa', 'user_mfa_settings',
        'staff_departments', 'staff_subject_assignments',
        'student_course_enrollments', 'student_gpa_records', 'student_risk_scores', 
        'student_welfare_records', 'risk_alerts',
        'rubric_criteria', 'rubric_levels', 'submission_files', 'submission_rubric_scores',
        'report_templates', 'reminder_schedule',
        'security_events', 'resource_permissions', 'resource_usage_log',
        'rooms', 'performance_metrics', 'pwa_installations',
        'plan_instances', 'pricing_tiers', 'principal_transfer_requests', 'program_credit_requirements'
    ];
BEGIN
    FOREACH t IN ARRAY tables
    LOOP
        EXECUTE format('ALTER TABLE IF EXISTS public.%I ENABLE ROW LEVEL SECURITY', t);
    END LOOP;
END $$;

-- ============================================================================
-- CREATE RLS POLICIES
-- ============================================================================

DO $$
DECLARE
    t TEXT;
    tenant_tables TEXT[] := ARRAY[
        'payment_gateways', 'payment_transactions', 'stripe_settings',
        'sms_settings', 'sms_templates', 'sms_messages',
        'tenant_config', 'tenant_settings', 'tenant_security_settings', 'tenant_plans',
        'staff_departments', 'staff_subject_assignments',
        'student_course_enrollments', 'student_gpa_records', 'student_risk_scores', 
        'student_welfare_records', 'risk_alerts',
        'rubric_criteria', 'rubric_levels', 'submission_files', 'submission_rubric_scores',
        'report_templates', 'reminder_schedule',
        'resource_permissions', 'resource_usage_log',
        'rooms', 'performance_metrics', 'pwa_installations',
        'plan_instances', 'principal_transfer_requests', 'program_credit_requirements'
    ];
BEGIN
    FOREACH t IN ARRAY tenant_tables
    LOOP
        BEGIN
            EXECUTE format('
                CREATE POLICY "tenant_isolation_%I" ON public.%I
                FOR ALL USING (tenant_id = (SELECT (auth.jwt() -> ''app_metadata'' ->> ''tenant_id'')::uuid))',
                t, t
            );
        EXCEPTION WHEN duplicate_object THEN
            NULL;
        END;
    END LOOP;
END $$;

-- ============================================================================
-- CREATE INDEXES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_payment_transactions_tenant ON public.payment_transactions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_status ON public.payment_transactions(status);
CREATE INDEX IF NOT EXISTS idx_sms_messages_tenant ON public.sms_messages(tenant_id);
CREATE INDEX IF NOT EXISTS idx_sms_messages_status ON public.sms_messages(status);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON public.user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_active ON public.user_sessions(is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_student_risk_scores_student ON public.student_risk_scores(student_id);
CREATE INDEX IF NOT EXISTS idx_risk_alerts_student ON public.risk_alerts(student_id);
CREATE INDEX IF NOT EXISTS idx_risk_alerts_unresolved ON public.risk_alerts(is_resolved) WHERE is_resolved = false;
CREATE INDEX IF NOT EXISTS idx_security_events_tenant ON public.security_events(tenant_id);
CREATE INDEX IF NOT EXISTS idx_security_events_type ON public.security_events(event_type);
CREATE INDEX IF NOT EXISTS idx_reminder_schedule_scheduled ON public.reminder_schedule(scheduled_for) WHERE status = 'pending';
