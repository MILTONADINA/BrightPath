-- Parent Account Auto-Creation Trigger
-- Automatically creates parent/guardian accounts when students are admitted

-- First, add missing columns to students table if they don't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'students' 
        AND column_name = 'guardian_email'
    ) THEN
        ALTER TABLE public.students ADD COLUMN guardian_email TEXT;
        COMMENT ON COLUMN public.students.guardian_email IS 'Primary guardian email for auto-account creation';
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'students' 
        AND column_name = 'guardian_name'
    ) THEN
        ALTER TABLE public.students ADD COLUMN guardian_name TEXT;
        COMMENT ON COLUMN public.students.guardian_name IS 'Primary guardian full name';
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'students' 
        AND column_name = 'guardian_phone'
    ) THEN
        ALTER TABLE public.students ADD COLUMN guardian_phone TEXT;
        COMMENT ON COLUMN public.students.guardian_phone IS 'Primary guardian phone number';
    END IF;
    
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'students' 
        AND column_name = 'guardian_relationship'
    ) THEN
        ALTER TABLE public.students ADD COLUMN guardian_relationship TEXT;
        COMMENT ON COLUMN public.students.guardian_relationship IS 'Relationship to student (e.g., mother, father, guardian)';
    END IF;
END $$;

-- Function to auto-create parent account when student with guardian info is inserted
CREATE OR REPLACE FUNCTION public.auto_create_parent_account()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_parent_id UUID;
  v_parent_email TEXT;
  v_activation_token UUID;
BEGIN
  -- Check if guardian email is provided
  IF NEW.guardian_email IS NOT NULL AND NEW.guardian_email != '' THEN
    v_parent_email := LOWER(TRIM(NEW.guardian_email));
    
    -- Check if parent already exists (by email)
    SELECT id INTO v_parent_id
    FROM public.profiles
    WHERE LOWER(email) = v_parent_email
    LIMIT 1;
    
    -- If parent doesn't exist, create account
    IF v_parent_id IS NULL THEN
      -- Generate activation token
      v_activation_token := gen_random_uuid();
      
      -- Create user in auth.users (pending activation)
      -- NOTE: This requires Supabase admin API or service role
      -- For now, we'll create a pending_parent_accounts table that the backend processes
      
      INSERT INTO public.pending_parent_accounts (
        email,
        full_name,
        phone,
        relationship_to_student,
        student_id,
        tenant_id,
        activation_token,
        created_at,
        expires_at
      ) VALUES (
        v_parent_email,
        NEW.guardian_name,
        NEW.guardian_phone,
        COALESCE(NEW.guardian_relationship, 'parent'),
        NEW.id,
        NEW.tenant_id,
        v_activation_token,
        NOW(),
        NOW() + INTERVAL '7 days'
      )
      ON CONFLICT (email, tenant_id) 
      DO UPDATE SET
        -- Link to additional student if parent already has pending account
        student_id = CASE 
          WHEN pending_parent_accounts.student_id != NEW.id 
          THEN pending_parent_accounts.student_id 
          ELSE NEW.id 
        END,
        updated_at = NOW();
      
      -- Log the pending account creation
      RAISE NOTICE 'Created pending parent account for % (student: %)', v_parent_email, NEW.id;
    ELSE
      -- Parent exists, just link to student
      INSERT INTO public.student_guardians (
        student_id,
        guardian_id,
        relationship,
        is_primary,
        is_emergency_contact,
        can_pickup,
        tenant_id
      ) VALUES (
        NEW.id,
        v_parent_id,
        COALESCE(NEW.guardian_relationship, 'parent'),
        TRUE,
        TRUE,
        TRUE,
        NEW.tenant_id
      )
      ON CONFLICT (student_id, guardian_id) DO NOTHING;
      
      RAISE NOTICE 'Linked existing parent % to student %', v_parent_id, NEW.id;
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create pending_parent_accounts table
CREATE TABLE IF NOT EXISTS public.pending_parent_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  full_name TEXT,
  phone TEXT,
  relationship_to_student TEXT,
  student_id UUID REFERENCES public.students(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  activation_token UUID NOT NULL UNIQUE,
  activation_sent_at TIMESTAMPTZ,
  activated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  CONSTRAINT pending_parent_accounts_email_tenant_unique UNIQUE (email, tenant_id)
);

-- RLS policies for pending_parent_accounts
ALTER TABLE public.pending_parent_accounts ENABLE ROW LEVEL SECURITY;

-- Only service role and specific backend processes can access
CREATE POLICY "Service role can manage pending parent accounts"
  ON public.pending_parent_accounts
  FOR ALL
  USING (auth.role() = 'service_role');

-- Add trigger to students table
DROP TRIGGER IF EXISTS student_create_parent_account ON public.students;
CREATE TRIGGER student_create_parent_account
  AFTER INSERT ON public.students
  FOR EACH ROW
  WHEN (NEW.guardian_email IS NOT NULL)
  EXECUTE FUNCTION public.auto_create_parent_account();

-- Add updated_at trigger
CREATE TRIGGER set_pending_parent_accounts_updated_at
  BEFORE UPDATE ON public.pending_parent_accounts
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Indexes for performance
CREATE INDEX IF NOT EXISTS pending_parent_accounts_email_idx ON public.pending_parent_accounts(email);
CREATE INDEX IF NOT EXISTS pending_parent_accounts_tenant_idx ON public.pending_parent_accounts(tenant_id);
CREATE INDEX IF NOT EXISTS pending_parent_accounts_token_idx ON public.pending_parent_accounts(activation_token);
CREATE INDEX IF NOT EXISTS pending_parent_accounts_expires_idx ON public.pending_parent_accounts(expires_at);

-- Function to send activation email (to be called by backend)
CREATE OR REPLACE FUNCTION public.send_parent_activation_email(p_pending_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_email TEXT;
  v_name TEXT;
  v_token UUID;
  v_result JSONB;
BEGIN
  -- Get pending account details
  SELECT email, full_name, activation_token
  INTO v_email, v_name, v_token
  FROM public.pending_parent_accounts
  WHERE id = p_pending_id
    AND activated_at IS NULL
    AND expires_at > NOW();
  
  IF v_email IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Pending account not found or expired');
  END IF;
  
  -- Update sent timestamp
  UPDATE public.pending_parent_accounts
  SET activation_sent_at = NOW(),
      updated_at = NOW()
  WHERE id = p_pending_id;
  
  -- Return data for email sending (backend will actually send)
  RETURN jsonb_build_object(
    'success', true,
    'email', v_email,
    'name', v_name,
    'activation_link', format('/onboarding/end-user?token=%s', v_token),
    'token', v_token
  );
END;
$$;

COMMENT ON TABLE public.pending_parent_accounts IS 'Stores pending parent/guardian accounts that need activation when students are admitted';
COMMENT ON FUNCTION public.auto_create_parent_account() IS 'Automatically creates pending parent accounts when students with guardian info are inserted';
COMMENT ON FUNCTION public.send_parent_activation_email(UUID) IS 'Prepares data for sending parent activation email (actual sending done by backend/edge function)';


