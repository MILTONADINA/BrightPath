-- Migration: Add broadcast_logs and sms_logs tables
-- Description: Tables for SMS/email delivery logging
-- NOTE: Removed FK reference to broadcasts table as it may not exist

-- 1. Create broadcast_message_logs table for individual message tracking
-- NOTE: This is separate from broadcast_logs which tracks broadcast summaries
DROP TABLE IF EXISTS public.broadcast_message_logs CASCADE;
CREATE TABLE IF NOT EXISTS public.broadcast_message_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    broadcast_id UUID,  -- References broadcast_logs.id for summary tracking
    recipient_type VARCHAR(50), -- 'sms', 'email', 'whatsapp'
    recipient TEXT NOT NULL, -- phone number or email
    message TEXT NOT NULL,
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'delivered', 'failed', 'simulated')),
    provider VARCHAR(100), -- 'africastalking', 'infobip', 'twilio', etc.
    external_id VARCHAR(255), -- Message ID from provider
    error_message TEXT,
    sent_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Ensure broadcast_logs table exists with correct structure (from earlier migration)
-- Add missing columns if they don't exist
ALTER TABLE public.broadcast_logs 
    ADD COLUMN IF NOT EXISTS broadcast_type TEXT,
    ADD COLUMN IF NOT EXISTS template_id UUID,
    ADD COLUMN IF NOT EXISTS subject TEXT,
    ADD COLUMN IF NOT EXISTS content TEXT,
    ADD COLUMN IF NOT EXISTS channels JSONB,
    ADD COLUMN IF NOT EXISTS recipient_count INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS sent_count INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS delivered_count INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS failed_count INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS initiated_by UUID,
    ADD COLUMN IF NOT EXISTS approved_by UUID,
    ADD COLUMN IF NOT EXISTS sent_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS organization_id UUID;


-- Indexes for broadcast_message_logs
CREATE INDEX IF NOT EXISTS idx_broadcast_message_logs_tenant_id ON public.broadcast_message_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_broadcast_message_logs_broadcast_id ON public.broadcast_message_logs(broadcast_id);
CREATE INDEX IF NOT EXISTS idx_broadcast_message_logs_recipient ON public.broadcast_message_logs(recipient);
CREATE INDEX IF NOT EXISTS idx_broadcast_message_logs_status ON public.broadcast_message_logs(status);
CREATE INDEX IF NOT EXISTS idx_broadcast_message_logs_created_at ON public.broadcast_message_logs(created_at);

-- RLS for broadcast_message_logs
ALTER TABLE public.broadcast_message_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "broadcast_message_logs_tenant_isolation" ON public.broadcast_message_logs;
CREATE POLICY "broadcast_message_logs_tenant_isolation" ON public.broadcast_message_logs
    FOR ALL
    USING (tenant_id IN (
        SELECT tenant_id FROM public.user_roles WHERE user_id = auth.uid()
    ));

-- 2. Create sms_logs table for edge function tracking
DROP TABLE IF EXISTS public.sms_logs CASCADE;
CREATE TABLE IF NOT EXISTS public.sms_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID,  -- Optional, allows for anonymous logging
    phone_number VARCHAR(50) NOT NULL,
    message TEXT NOT NULL,
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'simulated', 'failed', 'delivered')),
    provider VARCHAR(100), -- 'africastalking', 'infobip', 'simulation'
    external_id VARCHAR(255), -- Message ID from provider
    error TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for sms_logs
CREATE INDEX IF NOT EXISTS idx_sms_logs_tenant_id ON public.sms_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_sms_logs_phone_number ON public.sms_logs(phone_number);
CREATE INDEX IF NOT EXISTS idx_sms_logs_created_at ON public.sms_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_sms_logs_status ON public.sms_logs(status);

-- RLS for sms_logs
ALTER TABLE public.sms_logs ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to insert (for edge functions)
DROP POLICY IF EXISTS "sms_logs_insert_authenticated" ON public.sms_logs;
CREATE POLICY "sms_logs_insert_authenticated" ON public.sms_logs
    FOR INSERT
    TO authenticated
    WITH CHECK (true);

-- Allow read by tenant
DROP POLICY IF EXISTS "sms_logs_read_tenant" ON public.sms_logs;
CREATE POLICY "sms_logs_read_tenant" ON public.sms_logs
    FOR SELECT
    USING (tenant_id IS NULL OR tenant_id IN (
        SELECT tenant_id FROM public.user_roles WHERE user_id = auth.uid()
    ));

-- 3. Grant permissions
GRANT ALL ON public.broadcast_message_logs TO authenticated;
GRANT ALL ON public.sms_logs TO authenticated;
GRANT ALL ON public.broadcast_message_logs TO service_role;
GRANT ALL ON public.sms_logs TO service_role;

-- 4. Add updated_at trigger for broadcast_message_logs
CREATE OR REPLACE FUNCTION update_broadcast_message_logs_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_broadcast_message_logs_updated_at ON public.broadcast_message_logs;
CREATE TRIGGER set_broadcast_message_logs_updated_at
    BEFORE UPDATE ON public.broadcast_message_logs
    FOR EACH ROW
    EXECUTE FUNCTION update_broadcast_message_logs_updated_at();
