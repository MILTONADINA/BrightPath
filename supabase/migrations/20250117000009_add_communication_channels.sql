-- Add communication channel enablement fields to communication_settings table
ALTER TABLE public.communication_settings
ADD COLUMN IF NOT EXISTS enable_sms BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS enable_whatsapp BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS enable_email BOOLEAN DEFAULT true;

-- Add comment
COMMENT ON COLUMN public.communication_settings.enable_sms IS 'Enable SMS channel for communications';
COMMENT ON COLUMN public.communication_settings.enable_whatsapp IS 'Enable WhatsApp channel for communications';
COMMENT ON COLUMN public.communication_settings.enable_email IS 'Enable Email channel for communications';

