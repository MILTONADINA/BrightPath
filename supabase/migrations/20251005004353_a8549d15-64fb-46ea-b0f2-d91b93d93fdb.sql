-- Create email whitelist table for pre-approved institutional emails
CREATE TABLE IF NOT EXISTS email_whitelist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  user_type TEXT NOT NULL CHECK (user_type IN ('staff', 'student', 'parent')),
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  tenant_id UUID NOT NULL,
  school_id UUID,
  approved_by UUID REFERENCES profiles(id),
  approved_at TIMESTAMPTZ DEFAULT NOW(),
  used BOOLEAN DEFAULT false,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  CONSTRAINT valid_institutional_email CHECK (
    user_type = 'parent' OR 
    (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}$')
  )
);

-- Enable RLS
ALTER TABLE email_whitelist ENABLE ROW LEVEL SECURITY;

-- Admins can manage email whitelist
CREATE POLICY "Admins manage email whitelist"
ON email_whitelist FOR ALL
USING (
  tenant_id = get_user_tenant(auth.uid()) AND
  (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'principal'))
);

-- Users can view their own whitelisted email
CREATE POLICY "Users view own whitelisted email"
ON email_whitelist FOR SELECT
USING (email = (SELECT email FROM auth.users WHERE id = auth.uid()));

-- Function to check if email is whitelisted and available
CREATE OR REPLACE FUNCTION is_email_whitelisted(
  p_email TEXT,
  p_user_type TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_whitelist_record email_whitelist%ROWTYPE;
  v_domain TEXT;
BEGIN
  -- Parents don't need whitelisting
  IF p_user_type = 'parent' THEN
    RETURN jsonb_build_object(
      'whitelisted', true,
      'message', 'Parent emails do not require pre-approval'
    );
  END IF;
  
  -- Check if email exists in whitelist
  SELECT * INTO v_whitelist_record
  FROM email_whitelist
  WHERE email = p_email
  AND user_type = p_user_type;
  
  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'whitelisted', false,
      'message', 'This email has not been pre-approved by your institution. Contact your IT department.'
    );
  END IF;
  
  -- Check if already used
  IF v_whitelist_record.used THEN
    RETURN jsonb_build_object(
      'whitelisted', false,
      'message', 'This email has already been used to create an account'
    );
  END IF;
  
  -- Check if expired
  IF v_whitelist_record.expires_at IS NOT NULL AND v_whitelist_record.expires_at < NOW() THEN
    RETURN jsonb_build_object(
      'whitelisted', false,
      'message', 'This email invitation has expired. Request a new one from your IT department.'
    );
  END IF;
  
  -- Email is valid and available
  RETURN jsonb_build_object(
    'whitelisted', true,
    'first_name', v_whitelist_record.first_name,
    'last_name', v_whitelist_record.last_name,
    'tenant_id', v_whitelist_record.tenant_id,
    'school_id', v_whitelist_record.school_id
  );
END;
$$;

-- Function to mark email as used after successful signup
CREATE OR REPLACE FUNCTION mark_email_used(p_email TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE email_whitelist
  SET used = true,
      used_at = NOW()
  WHERE email = p_email;
END;
$$;

-- Create institutional domain settings table
CREATE TABLE IF NOT EXISTS institutional_domains (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  school_id UUID,
  domain TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  created_by UUID REFERENCES profiles(id),
  UNIQUE(tenant_id, domain)
);

-- Enable RLS
ALTER TABLE institutional_domains ENABLE ROW LEVEL SECURITY;

-- Admins manage domains
CREATE POLICY "Admins manage institutional domains"
ON institutional_domains FOR ALL
USING (
  tenant_id = get_user_tenant(auth.uid()) AND
  (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'principal'))
);

-- Everyone can view active domains
CREATE POLICY "View active institutional domains"
ON institutional_domains FOR SELECT
USING (is_active = true);