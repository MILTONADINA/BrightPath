-- Add missing columns to tables

-- Add template_id to broadcast_logs if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'broadcast_logs' 
    AND column_name = 'template_id'
  ) THEN
    ALTER TABLE public.broadcast_logs ADD COLUMN template_id UUID REFERENCES public.communication_templates(id);
  END IF;
END $$;

-- Add organization_id to communication_templates if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'communication_templates' 
    AND column_name = 'organization_id'
  ) THEN
    ALTER TABLE public.communication_templates ADD COLUMN organization_id UUID REFERENCES public.organizations(id);
  END IF;
END $$;

-- Add reviewer_role to message_approvals if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'message_approvals' 
    AND column_name = 'reviewer_role'
  ) THEN
    ALTER TABLE public.message_approvals ADD COLUMN reviewer_role app_role;
  END IF;
END $$;

-- Add missing communication_settings columns
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'communication_settings' 
    AND column_name = 'email_enabled'
  ) THEN
    ALTER TABLE public.communication_settings ADD COLUMN email_enabled BOOLEAN DEFAULT true;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'communication_settings' 
    AND column_name = 'sms_enabled'
  ) THEN
    ALTER TABLE public.communication_settings ADD COLUMN sms_enabled BOOLEAN DEFAULT false;
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'communication_settings' 
    AND column_name = 'push_enabled'
  ) THEN
    ALTER TABLE public.communication_settings ADD COLUMN push_enabled BOOLEAN DEFAULT true;
  END IF;
END $$;