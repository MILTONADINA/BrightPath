-- Add department_id to user_roles for HOD scope tracking
ALTER TABLE public.user_roles
ADD COLUMN IF NOT EXISTS department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_user_roles_department ON public.user_roles(department_id) WHERE role = 'hod';

-- Improve notifications table for HOD assignment tracking
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'notification_type') THEN
    ALTER TABLE public.notifications
    ADD COLUMN notification_type TEXT DEFAULT 'general';
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'metadata') THEN
    ALTER TABLE public.notifications
    ADD COLUMN metadata JSONB DEFAULT '{}'::jsonb;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'action_url') THEN
    ALTER TABLE public.notifications
    ADD COLUMN action_url TEXT;
  END IF;
END $$;

-- Create function to send HOD assignment notifications
CREATE OR REPLACE FUNCTION public.notify_hod_assignment(
  p_tenant_id UUID,
  p_school_id UUID,
  p_department_id UUID,
  p_department_name TEXT,
  p_old_hod_id UUID,
  p_new_hod_id UUID,
  p_assigned_by_name TEXT
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old_hod_name TEXT;
  v_new_hod_name TEXT;
BEGIN
  -- Get names
  IF p_old_hod_id IS NOT NULL THEN
    SELECT full_name INTO v_old_hod_name FROM profiles WHERE id = p_old_hod_id;
  END IF;
  
  SELECT full_name INTO v_new_hod_name FROM profiles WHERE id = p_new_hod_id;
  
  -- Notify old HOD (removal)
  IF p_old_hod_id IS NOT NULL THEN
    INSERT INTO notifications (
      tenant_id,
      user_id,
      notification_type,
      subject,
      body,
      channel,
      status,
      metadata,
      action_url
    ) VALUES (
      p_tenant_id,
      p_old_hod_id,
      'hod_removed',
      'HOD Role Removed',
      'Your role as Head of Department for ' || p_department_name || ' has been reassigned to ' || v_new_hod_name || '.',
      'in_app',
      'sent',
      jsonb_build_object('department_id', p_department_id, 'department_name', p_department_name),
      '/hod/dashboard'
    );
  END IF;
  
  -- Notify new HOD (assignment)
  INSERT INTO notifications (
    tenant_id,
    user_id,
    notification_type,
    subject,
    body,
    channel,
    status,
    metadata,
    action_url
  ) VALUES (
    p_tenant_id,
    p_new_hod_id,
    'hod_assigned',
    'HOD Role Assigned',
    'You have been assigned as Head of Department for ' || p_department_name || ' by ' || p_assigned_by_name || '.',
    'in_app',
    'sent',
    jsonb_build_object('department_id', p_department_id, 'department_name', p_department_name),
    '/hod/dashboard'
  );
  
  -- Notify assigner (confirmation)
  INSERT INTO notifications (
    tenant_id,
    user_id,
    notification_type,
    subject,
    body,
    channel,
    status,
    metadata,
    action_url
  ) VALUES (
    p_tenant_id,
    auth.uid(),
    'hod_assignment_confirmed',
    'HOD Assignment Confirmed',
    v_new_hod_name || ' has been assigned as HOD for ' || p_department_name || '.',
    'in_app',
    'sent',
    jsonb_build_object('department_id', p_department_id, 'department_name', p_department_name),
    '/principal/staff'
  );
END;
$$;

-- Update assign_hod function to include notifications and department_id in user_roles
CREATE OR REPLACE FUNCTION public.assign_hod(
  p_department_id UUID,
  p_new_hod_id UUID,
  p_reason TEXT DEFAULT NULL
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old_hod_id UUID;
  v_tenant_id UUID;
  v_school_id UUID;
  v_department_name TEXT;
  v_staff_id UUID;
  v_assigner_name TEXT;
BEGIN
  -- Get department info
  SELECT tenant_id, school_id, name, hod_id
  INTO v_tenant_id, v_school_id, v_department_name, v_old_hod_id
  FROM departments
  WHERE id = p_department_id;
  
  IF v_tenant_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Department not found');
  END IF;
  
  -- Get assigner name
  SELECT full_name INTO v_assigner_name FROM profiles WHERE id = auth.uid();
  
  -- Get staff record for new HOD
  SELECT id INTO v_staff_id FROM staff WHERE profile_id = p_new_hod_id;
  
  IF v_staff_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Staff record not found for new HOD');
  END IF;
  
  -- Remove old HOD role (with department_id filter)
  IF v_old_hod_id IS NOT NULL THEN
    DELETE FROM user_roles
    WHERE user_id = v_old_hod_id
    AND role = 'hod'
    AND department_id = p_department_id;
  END IF;
  
  -- Add new HOD role with department_id
  INSERT INTO user_roles (user_id, tenant_id, school_id, role, department_id)
  VALUES (p_new_hod_id, v_tenant_id, v_school_id, 'hod', p_department_id)
  ON CONFLICT (user_id, tenant_id, school_id, role, COALESCE(department_id, '00000000-0000-0000-0000-000000000000'::uuid))
  DO UPDATE SET department_id = p_department_id;
  
  -- Link staff to department (primary)
  INSERT INTO staff_departments (staff_id, department_id, is_primary)
  VALUES (v_staff_id, p_department_id, true)
  ON CONFLICT (staff_id, department_id)
  DO UPDATE SET is_primary = true;
  
  -- Update department hod_id
  UPDATE departments
  SET hod_id = p_new_hod_id, updated_at = NOW()
  WHERE id = p_department_id;
  
  -- Log assignment
  INSERT INTO hod_assignments (
    tenant_id, school_id, department_id,
    old_hod_id, new_hod_id, assigned_by, reason
  ) VALUES (
    v_tenant_id, v_school_id, p_department_id,
    v_old_hod_id, p_new_hod_id, auth.uid(), p_reason
  );
  
  -- Send notifications
  PERFORM notify_hod_assignment(
    v_tenant_id, v_school_id, p_department_id, v_department_name,
    v_old_hod_id, p_new_hod_id, v_assigner_name
  );
  
  RETURN jsonb_build_object(
    'success', true,
    'old_hod_id', v_old_hod_id,
    'new_hod_id', p_new_hod_id
  );
END;
$$;

-- Add unique constraint for user_roles with department_id
DROP INDEX IF EXISTS idx_user_roles_unique;
CREATE UNIQUE INDEX idx_user_roles_unique_with_dept 
ON public.user_roles (user_id, tenant_id, school_id, role, COALESCE(department_id, '00000000-0000-0000-0000-000000000000'::uuid));

COMMENT ON COLUMN user_roles.department_id IS 'Optional department scope for HOD role';
COMMENT ON FUNCTION notify_hod_assignment IS 'Sends notifications to old HOD, new HOD, and assigner';
COMMENT ON FUNCTION assign_hod IS 'Assigns HOD with proper scope, notifications, and audit trail';