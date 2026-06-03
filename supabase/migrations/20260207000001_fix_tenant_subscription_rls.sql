-- Add RLS policy for tenant_subscription table
-- This allows authenticated users to read subscriptions for their own tenant

-- First enable RLS on the table if not already enabled
ALTER TABLE "public"."tenant_subscription" ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any (to avoid duplicates)
DROP POLICY IF EXISTS "Users can view own tenant subscription" ON "public"."tenant_subscription";
DROP POLICY IF EXISTS "Users can manage own tenant subscription" ON "public"."tenant_subscription";

-- Create policy: Users can view subscriptions for tenants they belong to
CREATE POLICY "Users can view own tenant subscription"
  ON "public"."tenant_subscription"
  FOR SELECT
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );

-- Create policy: Users can insert/update subscriptions for tenants they belong to
-- This is typically restricted to admins but we use the same tenant check
CREATE POLICY "Users can manage own tenant subscription"
  ON "public"."tenant_subscription"
  FOR ALL
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
  );

-- Ensure service role can bypass RLS
GRANT ALL ON "public"."tenant_subscription" TO service_role;
