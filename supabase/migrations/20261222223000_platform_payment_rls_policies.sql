-- INV-TENANCY-030 and INV-MONEY-271: row-level security policies for the four
-- platform payment tables. Additive; no grant moves. The service role reads and appends (the application predicates
-- tenant and school); the restrictive policy refuses every client role even if
-- a later grant or permissive policy would otherwise admit one.
-- TENANT transactional: quotes, journal and matched receipts. CONTROL_PLANE:
-- unmatched receipts.
-- Forward recovery: policies only, no data; a later migration replaces a policy, and no client role is ever admitted to recover.
BEGIN;
CREATE POLICY platform_payment_quotes_service_read ON public.platform_payment_quotes
  FOR SELECT TO service_role USING (true);
CREATE POLICY platform_payment_quotes_service_append ON public.platform_payment_quotes
  FOR INSERT TO service_role WITH CHECK (true);
CREATE POLICY platform_payment_quotes_deny_client ON public.platform_payment_quotes
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY platform_payment_journal_service_read ON public.platform_payment_journal
  FOR SELECT TO service_role USING (true);
CREATE POLICY platform_payment_journal_service_append ON public.platform_payment_journal
  FOR INSERT TO service_role WITH CHECK (true);
CREATE POLICY platform_payment_journal_deny_client ON public.platform_payment_journal
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY platform_payment_callback_receipts_service_read ON public.platform_payment_callback_receipts
  FOR SELECT TO service_role USING (true);
CREATE POLICY platform_payment_callback_receipts_service_append ON public.platform_payment_callback_receipts
  FOR INSERT TO service_role WITH CHECK (true);
CREATE POLICY platform_payment_callback_receipts_deny_client ON public.platform_payment_callback_receipts
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY platform_payment_callback_unmatched_service_read ON public.platform_payment_callback_unmatched
  FOR SELECT TO service_role USING (true);
CREATE POLICY platform_payment_callback_unmatched_service_append ON public.platform_payment_callback_unmatched
  FOR INSERT TO service_role WITH CHECK (true);
CREATE POLICY platform_payment_callback_unmatched_deny_client ON public.platform_payment_callback_unmatched
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
COMMIT;
