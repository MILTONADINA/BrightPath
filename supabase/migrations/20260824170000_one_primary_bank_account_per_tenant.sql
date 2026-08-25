-- A payer must never receive two competing primary transfer destinations.
-- Refuse an ambiguous legacy state instead of silently choosing which account
-- should keep receiving money; an operator must resolve it before retrying.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.bank_accounts
    WHERE is_primary IS TRUE
    GROUP BY tenant_id
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION
      'duplicate primary bank accounts block the tenant uniqueness constraint';
  END IF;
END
$$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_bank_accounts_one_primary_per_tenant
  ON public.bank_accounts (tenant_id)
  WHERE is_primary IS TRUE;
