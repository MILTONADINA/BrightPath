-- Fix onboarding_state persona check constraint
-- The constraint is rejecting "school_admin" but that's what we need for standalone school signups

-- First, drop the old constraint
ALTER TABLE public.onboarding_state 
DROP CONSTRAINT IF EXISTS onboarding_state_persona_check;

-- Add the correct constraint with both valid persona types
ALTER TABLE public.onboarding_state
ADD CONSTRAINT onboarding_state_persona_check 
CHECK (persona IN ('school_admin', 'end_user'));