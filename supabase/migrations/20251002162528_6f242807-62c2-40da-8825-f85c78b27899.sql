-- Create country_presets table for Africa localization
CREATE TABLE IF NOT EXISTS public.country_presets (
  id TEXT PRIMARY KEY, -- ISO 3166-1 alpha-2 code (KE, NG, GH, etc.)
  name TEXT NOT NULL,
  currency JSONB NOT NULL, -- {code, symbol, decimals, format}
  education JSONB NOT NULL, -- {levels[], examBoards[], defaultCalendar}
  formats JSONB NOT NULL, -- {phone, date, time}
  messaging JSONB NOT NULL, -- {smsConstraints, whatsappGuidelines, providers[]}
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.country_presets ENABLE ROW LEVEL SECURITY;

-- Everyone can view country presets (needed for signup flow)
CREATE POLICY "Anyone can view country presets"
  ON public.country_presets
  FOR SELECT
  USING (true);

-- Only vendors/admins can modify
CREATE POLICY "Vendors manage country presets"
  ON public.country_presets
  FOR ALL
  USING (has_role(auth.uid(), 'vendor'::app_role));