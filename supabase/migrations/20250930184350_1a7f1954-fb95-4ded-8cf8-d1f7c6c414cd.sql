-- Update tenants table RLS policies for owner management
DROP POLICY IF EXISTS "Admins manage tenants" ON public.tenants;
DROP POLICY IF EXISTS "Users view own tenant" ON public.tenants;

-- Owners can manage all tenants
CREATE POLICY "Owners manage all tenants" 
ON public.tenants 
FOR ALL 
USING (has_role(auth.uid(), 'owner'::app_role))
WITH CHECK (has_role(auth.uid(), 'owner'::app_role));

-- Admins view own tenant
CREATE POLICY "Admins view own tenant" 
ON public.tenants 
FOR SELECT 
USING (has_role(auth.uid(), 'admin'::app_role) AND id = get_user_tenant(auth.uid()));

-- Users view own tenant
CREATE POLICY "Users view own tenant" 
ON public.tenants 
FOR SELECT 
USING (id = get_user_tenant(auth.uid()));

-- Update schools RLS for owner access
CREATE POLICY "Owners manage all schools" 
ON public.schools 
FOR ALL 
USING (has_role(auth.uid(), 'owner'::app_role))
WITH CHECK (has_role(auth.uid(), 'owner'::app_role));