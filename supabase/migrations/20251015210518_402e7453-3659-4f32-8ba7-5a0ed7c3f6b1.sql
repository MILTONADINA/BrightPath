-- Fix onboarding_state trigger to update last_updated_at instead of missing updated_at
CREATE OR REPLACE FUNCTION public.update_last_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.last_updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Recreate trigger to use the new function
DROP TRIGGER IF EXISTS update_onboarding_state_updated_at ON public.onboarding_state;
CREATE TRIGGER update_onboarding_state_updated_at
BEFORE UPDATE ON public.onboarding_state
FOR EACH ROW
EXECUTE FUNCTION public.update_last_updated_at_column();