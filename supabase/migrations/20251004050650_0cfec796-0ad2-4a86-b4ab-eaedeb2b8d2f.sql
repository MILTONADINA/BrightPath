-- Add tenant_id column to user_roles (nullable first)
ALTER TABLE public.user_roles ADD COLUMN IF NOT EXISTS tenant_id UUID;

-- Populate tenant_id from profiles
UPDATE public.user_roles ur
SET tenant_id = p.tenant_id
FROM public.profiles p
WHERE ur.user_id = p.id AND ur.tenant_id IS NULL;

-- Make tenant_id NOT NULL and add foreign key
ALTER TABLE public.user_roles 
  ALTER COLUMN tenant_id SET NOT NULL,
  ADD CONSTRAINT user_roles_tenant_id_fkey 
    FOREIGN KEY (tenant_id) REFERENCES public.tenants(id) ON DELETE CASCADE;

-- Add created_by column
ALTER TABLE public.user_roles ADD COLUMN IF NOT EXISTS created_by UUID;
ALTER TABLE public.user_roles ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT now();

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_tenant_id ON public.user_roles(tenant_id);
CREATE INDEX IF NOT EXISTS idx_user_roles_school_id ON public.user_roles(school_id);

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view their own roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can view all roles in tenant" ON public.user_roles;
DROP POLICY IF EXISTS "Admins can manage roles in tenant" ON public.user_roles;

-- RLS Policies for user_roles
CREATE POLICY "Users can view their own roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Admins can view all roles in tenant"
ON public.user_roles
FOR SELECT
TO authenticated
USING (
  tenant_id = get_user_tenant(auth.uid()) 
  AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'owner'::app_role))
);

CREATE POLICY "Admins can manage roles in tenant"
ON public.user_roles
FOR ALL
TO authenticated
USING (
  tenant_id = get_user_tenant(auth.uid()) 
  AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'owner'::app_role))
)
WITH CHECK (
  tenant_id = get_user_tenant(auth.uid()) 
  AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'owner'::app_role))
);