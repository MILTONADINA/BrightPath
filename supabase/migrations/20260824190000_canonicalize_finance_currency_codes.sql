-- INV-MONEY-006: currency is a query/storage key and therefore has one canonical spelling.
UPDATE public.tenants
SET currency = upper(btrim(currency))
WHERE currency IS DISTINCT FROM upper(btrim(currency));

UPDATE public.invoices
SET currency = upper(btrim(currency))
WHERE currency IS NOT NULL
  AND currency IS DISTINCT FROM upper(btrim(currency));

UPDATE public.payments
SET currency = upper(btrim(currency))
WHERE currency IS NOT NULL
  AND currency IS DISTINCT FROM upper(btrim(currency));

UPDATE public.bank_accounts
SET currency = upper(btrim(currency))
WHERE currency IS NOT NULL
  AND currency IS DISTINCT FROM upper(btrim(currency));
