-- Fix PUBLIC_CATALOG_DATA security issue
-- Restrict catalog tables to authenticated users only

-- Addon Catalog - RLS policies
CREATE POLICY "Authenticated users can view addon catalog"
ON public.addon_catalog
FOR SELECT
TO authenticated
USING (true);

-- Feature Catalog - RLS policies
CREATE POLICY "Authenticated users can view feature catalog"
ON public.feature_catalog
FOR SELECT
TO authenticated
USING (true);

-- Parameter Catalog - RLS policies
CREATE POLICY "Authenticated users can view parameter catalog"
ON public.parameter_catalog
FOR SELECT
TO authenticated
USING (true);

-- Plan Templates - RLS policies
CREATE POLICY "Authenticated users can view plan templates"
ON public.plan_templates
FOR SELECT
TO authenticated
USING (true);

-- Pricing Rules - RLS policies
CREATE POLICY "Authenticated users can view pricing rules"
ON public.pricing_rules
FOR SELECT
TO authenticated
USING (true);

-- Pricing Tiers - RLS policies
CREATE POLICY "Authenticated users can view pricing tiers"
ON public.pricing_tiers
FOR SELECT
TO authenticated
USING (true);

-- Country Presets - RLS policies (info level, but good practice)
CREATE POLICY "Authenticated users can view country presets"
ON public.country_presets
FOR SELECT
TO authenticated
USING (true);