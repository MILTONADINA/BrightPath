-- ============================================================================
-- Migration: Create webhook_logs table
-- Date: 2026-03-24
-- Purpose: The Stripe webhook handler (and potentially other webhook handlers)
--          logs events to a webhook_logs table that did not exist. This migration
--          creates it with RLS enabled and tenant_id scoping.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.webhook_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
    provider VARCHAR(50) NOT NULL,
    event_type VARCHAR(255) NOT NULL,
    event_id VARCHAR(255),
    payload JSONB,
    status VARCHAR(50) DEFAULT 'received',
    error_message TEXT,
    processed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for common query patterns
CREATE INDEX IF NOT EXISTS idx_webhook_logs_provider ON public.webhook_logs (provider, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_webhook_logs_event_id ON public.webhook_logs (event_id);
CREATE INDEX IF NOT EXISTS idx_webhook_logs_tenant ON public.webhook_logs (tenant_id, created_at DESC);

-- Auto-update trigger
CREATE TRIGGER trigger_set_updated_at_webhook_logs
    BEFORE UPDATE ON public.webhook_logs
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Enable RLS
ALTER TABLE public.webhook_logs ENABLE ROW LEVEL SECURITY;

-- Service role can do everything (backend access)
CREATE POLICY webhook_logs_service_role ON public.webhook_logs
    FOR ALL USING (
        (current_setting('request.jwt.claims', true)::json ->> 'role') = 'service_role'
    );

-- Tenant-scoped read access for admins
CREATE POLICY webhook_logs_select_tenant ON public.webhook_logs
    FOR SELECT USING (
        tenant_id IN (
            SELECT p.tenant_id FROM public.profiles p WHERE p.id = auth.uid()
        )
    );
