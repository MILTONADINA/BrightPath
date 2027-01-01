-- INV-MONEY-271 and INV-TENANCY-030: the quote table's tenant access path.
-- Additive; committed migrations are unchanged.
-- Restore path: forward-only. The index holds no data and nothing depends on it.
BEGIN;
CREATE INDEX platform_payment_quotes_tenant ON public.platform_payment_quotes (tenant_id);
COMMIT;
