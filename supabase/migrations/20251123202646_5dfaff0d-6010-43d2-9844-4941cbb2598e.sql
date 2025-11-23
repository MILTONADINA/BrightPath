-- Batch 10: Fix security_audit_log and add missing columns to critical tables

-- Add missing columns to security_audit_log
ALTER TABLE public.security_audit_log 
ADD COLUMN IF NOT EXISTS event_type TEXT,
ADD COLUMN IF NOT EXISTS url TEXT,
ADD COLUMN IF NOT EXISTS screen_resolution TEXT;

-- Add missing columns to otp_verifications
ALTER TABLE public.otp_verifications
ADD COLUMN IF NOT EXISTS phone TEXT;

-- Add missing columns to impersonation_sessions
ALTER TABLE public.impersonation_sessions
ADD COLUMN IF NOT EXISTS admin_user_id UUID,
ADD COLUMN IF NOT EXISTS target_tenant_id UUID,
ADD COLUMN IF NOT EXISTS session_data JSONB DEFAULT '{}'::jsonb;

-- Add missing columns to reauth_sessions  
ALTER TABLE public.reauth_sessions
ADD COLUMN IF NOT EXISTS ip_address TEXT,
ADD COLUMN IF NOT EXISTS user_agent TEXT,
ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

-- Add missing columns to username_identities
ALTER TABLE public.username_identities
ADD COLUMN IF NOT EXISTS login_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS last_used_at TIMESTAMPTZ;

-- Create indexes for new columns
CREATE INDEX IF NOT EXISTS idx_security_audit_log_event_type ON public.security_audit_log(event_type);
CREATE INDEX IF NOT EXISTS idx_otp_verifications_phone ON public.otp_verifications(phone);
CREATE INDEX IF NOT EXISTS idx_impersonation_sessions_admin_user ON public.impersonation_sessions(admin_user_id);
CREATE INDEX IF NOT EXISTS idx_reauth_sessions_ip_address ON public.reauth_sessions(ip_address);