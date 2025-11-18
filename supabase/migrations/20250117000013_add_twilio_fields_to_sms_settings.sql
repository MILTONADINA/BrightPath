-- Add Twilio-specific fields to sms_settings table
ALTER TABLE public.sms_settings
ADD COLUMN IF NOT EXISTS account_sid TEXT,
ADD COLUMN IF NOT EXISTS auth_token TEXT;

-- Add comment explaining the fields
COMMENT ON COLUMN public.sms_settings.account_sid IS 'Twilio Account SID (required for Twilio provider)';
COMMENT ON COLUMN public.sms_settings.auth_token IS 'Twilio Auth Token (required for Twilio provider)';

