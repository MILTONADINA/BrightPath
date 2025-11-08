-- Create PWA installations tracking table
CREATE TABLE IF NOT EXISTS public.pwa_installations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  device_info JSONB NOT NULL,
  install_source TEXT NOT NULL CHECK (install_source IN ('browser', 'store')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  UNIQUE(user_id, tenant_id)
);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_pwa_installations_tenant_id ON public.pwa_installations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_pwa_installations_user_id ON public.pwa_installations(user_id);
CREATE INDEX IF NOT EXISTS idx_pwa_installations_created_at ON public.pwa_installations(created_at);

-- Enable RLS
ALTER TABLE public.pwa_installations ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view their own installation records
CREATE POLICY "Users can view own pwa installations"
  ON public.pwa_installations
  FOR SELECT
  USING (auth.uid() = user_id);

-- Policy: Users can insert their own installation records
CREATE POLICY "Users can insert own pwa installations"
  ON public.pwa_installations
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Policy: Service role can manage all installation records
CREATE POLICY "Service role can manage all pwa installations"
  ON public.pwa_installations
  FOR ALL
  USING (auth.jwt() ->> 'role' = 'service_role');

-- Policy: Admins and owners can view all installations for their tenant
CREATE POLICY "Admins can view tenant pwa installations"
  ON public.pwa_installations
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.tenant_id = pwa_installations.tenant_id
        AND profiles.role IN ('admin', 'owner')
    )
  );

-- Add comment
COMMENT ON TABLE public.pwa_installations IS 'Tracks PWA installation events for analytics and feature adoption metrics';

