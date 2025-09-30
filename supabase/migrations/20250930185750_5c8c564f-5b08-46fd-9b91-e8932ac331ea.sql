-- Fix Critical Issues: Auth, RLS Policies, and Security

-- 1. Allow profiles to be inserted during signup (by the RPC function)
DROP POLICY IF EXISTS "Users view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins view all profiles" ON public.profiles;

CREATE POLICY "Users view own profile" ON public.profiles
  FOR SELECT USING (id = auth.uid());

CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE USING (id = auth.uid());

CREATE POLICY "Admins view all profiles" ON public.profiles
  FOR SELECT USING (has_role(auth.uid(), 'admin'::app_role));

-- Allow system to create profiles during signup
CREATE POLICY "System can create profiles" ON public.profiles
  FOR INSERT WITH CHECK (true);

-- 2. Tighten security on sensitive data tables
-- Feature flags should only be viewable by admins, not all authenticated users
DROP POLICY IF EXISTS "Authenticated users view feature flags" ON public.feature_flags;
CREATE POLICY "Admins view feature flags" ON public.feature_flags
  FOR SELECT USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'owner'::app_role));

-- 3. Add proper cascade delete for student profiles
ALTER TABLE public.students DROP CONSTRAINT IF EXISTS students_profile_id_fkey;
ALTER TABLE public.students 
  ADD CONSTRAINT students_profile_id_fkey 
  FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE CASCADE;

-- 4. Ensure user_roles has proper constraints
ALTER TABLE public.user_roles DROP CONSTRAINT IF EXISTS user_roles_user_id_fkey;
ALTER TABLE public.user_roles 
  ADD CONSTRAINT user_roles_user_id_fkey 
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;