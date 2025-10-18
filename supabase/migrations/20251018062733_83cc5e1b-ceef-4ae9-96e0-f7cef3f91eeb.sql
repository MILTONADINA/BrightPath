-- Payment Gateway Settings Tables (conditional creation)

-- M-Pesa Settings table (if doesn't exist)
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'mpesa_settings') THEN
    CREATE TABLE public.mpesa_settings (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
      shortcode TEXT NOT NULL,
      consumer_key TEXT NOT NULL,
      consumer_secret TEXT NOT NULL,
      passkey TEXT NOT NULL,
      is_sandbox BOOLEAN DEFAULT true,
      is_enabled BOOLEAN DEFAULT false,
      created_at TIMESTAMPTZ DEFAULT now(),
      updated_at TIMESTAMPTZ DEFAULT now(),
      UNIQUE(tenant_id)
    );

    ALTER TABLE public.mpesa_settings ENABLE ROW LEVEL SECURITY;

    CREATE POLICY "Admins manage M-Pesa settings"
      ON public.mpesa_settings
      FOR ALL
      USING (
        tenant_id = get_user_tenant(auth.uid())
        AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'owner'))
      );

    CREATE INDEX idx_mpesa_settings_tenant ON public.mpesa_settings(tenant_id);
  END IF;
END $$;

-- Stripe Settings table (if doesn't exist)
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'stripe_settings') THEN
    CREATE TABLE public.stripe_settings (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
      secret_key TEXT NOT NULL,
      publishable_key TEXT NOT NULL,
      webhook_secret TEXT,
      is_test_mode BOOLEAN DEFAULT true,
      is_enabled BOOLEAN DEFAULT false,
      created_at TIMESTAMPTZ DEFAULT now(),
      updated_at TIMESTAMPTZ DEFAULT now(),
      UNIQUE(tenant_id)
    );

    ALTER TABLE public.stripe_settings ENABLE ROW LEVEL SECURITY;

    CREATE POLICY "Admins manage Stripe settings"
      ON public.stripe_settings
      FOR ALL
      USING (
        tenant_id = get_user_tenant(auth.uid())
        AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'owner'))
      );

    CREATE INDEX idx_stripe_settings_tenant ON public.stripe_settings(tenant_id);
  END IF;
END $$;