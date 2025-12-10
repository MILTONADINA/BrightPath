-- Add communication sandbox mode columns to tenants table
-- These columns control whether communications (email, SMS, WhatsApp) are sent to real recipients or test mode

ALTER TABLE public.tenants 
ADD COLUMN IF NOT EXISTS communication_sandbox_mode boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS sandbox_approved_by uuid REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS sandbox_approved_at timestamptz;

-- Add comment for documentation
COMMENT ON COLUMN public.tenants.communication_sandbox_mode IS 'When true, all outbound communications are sent to test recipients only';
COMMENT ON COLUMN public.tenants.sandbox_approved_by IS 'User who approved switching from sandbox to live mode';
COMMENT ON COLUMN public.tenants.sandbox_approved_at IS 'Timestamp when live mode was approved';

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_tenants_sandbox_mode ON public.tenants(communication_sandbox_mode);
