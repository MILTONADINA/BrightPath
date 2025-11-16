-- MIGRATION 2: accessibility_preferences (safe to run, uses IF NOT EXISTS)
CREATE TABLE IF NOT EXISTS public.accessibility_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  high_contrast BOOLEAN DEFAULT false,
  large_text BOOLEAN DEFAULT false,
  reduced_motion BOOLEAN DEFAULT false,
  screen_reader_mode BOOLEAN DEFAULT false,
  keyboard_navigation BOOLEAN DEFAULT true,
  focus_indicators BOOLEAN DEFAULT true,
  dark_mode_style TEXT DEFAULT 'system' CHECK (dark_mode_style IN ('system', 'gray', 'amoled')),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id)
);

ALTER TABLE public.accessibility_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own accessibility preferences" ON public.accessibility_preferences;
CREATE POLICY "Users can view their own accessibility preferences"
  ON public.accessibility_preferences
  FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own accessibility preferences" ON public.accessibility_preferences;
CREATE POLICY "Users can insert their own accessibility preferences"
  ON public.accessibility_preferences
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own accessibility preferences" ON public.accessibility_preferences;
CREATE POLICY "Users can update their own accessibility preferences"
  ON public.accessibility_preferences
  FOR UPDATE
  USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_accessibility_preferences_updated_at ON public.accessibility_preferences;
CREATE TRIGGER update_accessibility_preferences_updated_at
  BEFORE UPDATE ON public.accessibility_preferences
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();