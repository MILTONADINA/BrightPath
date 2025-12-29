-- Add missing columns and tables for Phase 2 & 3 implementations

-- Add consents column to profiles if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'profiles' 
        AND column_name = 'consents'
    ) THEN
        ALTER TABLE public.profiles ADD COLUMN consents JSONB;
        COMMENT ON COLUMN public.profiles.consents IS 'User consent preferences with timestamps';
    END IF;
END $$;

-- Create integrations table if it doesn't exist
CREATE TABLE IF NOT EXISTS public.integrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    service TEXT NOT NULL,
    config JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT integrations_tenant_service_unique UNIQUE (tenant_id, service)
);

-- Fix: ensure columns exist if table was created by older migration
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'integrations' AND column_name = 'service') THEN
        ALTER TABLE public.integrations ADD COLUMN service TEXT NOT NULL DEFAULT '';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'integrations' AND column_name = 'config') THEN
         ALTER TABLE public.integrations ADD COLUMN config JSONB NOT NULL DEFAULT '{}'::jsonb;
    END IF;
      IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'integrations' AND column_name = 'tenant_id') THEN
        ALTER TABLE public.integrations ADD COLUMN tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE;
    END IF;
      IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'integrations' AND column_name = 'is_active') THEN
        ALTER TABLE public.integrations ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT true;
    END IF;
END $$;

-- Add RLS policies for integrations
ALTER TABLE public.integrations ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view integrations for their tenant
CREATE POLICY "Users can view their tenant's integrations"
    ON public.integrations
    FOR SELECT
    USING (
        tenant_id IN (
            SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
        )
    );

-- Policy: Users can manage integrations for their tenant (if they have permission)
CREATE POLICY "Users can manage their tenant's integrations"
    ON public.integrations
    FOR ALL
    USING (
        tenant_id IN (
            SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
        )
    )
    WITH CHECK (
        tenant_id IN (
            SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
        )
    );

-- Create updated_at trigger for integrations
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS set_integrations_updated_at ON public.integrations;
CREATE TRIGGER set_integrations_updated_at
    BEFORE UPDATE ON public.integrations
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS integrations_tenant_id_idx ON public.integrations(tenant_id);
CREATE INDEX IF NOT EXISTS integrations_service_idx ON public.integrations(service);
CREATE INDEX IF NOT EXISTS integrations_is_active_idx ON public.integrations(is_active);


