ALTER TABLE public.subscription_invoices
  ADD COLUMN IF NOT EXISTS plan_instance_id uuid
    REFERENCES public.plan_instances(id) ON DELETE RESTRICT;

-- Recover the formerly JSON-only identity where it is a valid UUID. Historical
-- duplicates remain immutable financial records; only the earliest keeps the
-- canonical key so new writes can be protected by database uniqueness.
UPDATE public.subscription_invoices
   SET plan_instance_id = (line_items->0->>'plan_instance_id')::uuid
 WHERE plan_instance_id IS NULL
   AND jsonb_typeof(line_items) = 'array'
   AND jsonb_array_length(line_items) > 0
   AND (line_items->0->>'plan_instance_id') ~*
       '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$';

WITH duplicates AS (
  SELECT id,
         ROW_NUMBER() OVER (
           PARTITION BY tenant_id, plan_instance_id,
                        billing_period_start, billing_period_end
           ORDER BY created_at ASC NULLS LAST, id ASC
         ) AS position
    FROM public.subscription_invoices
   WHERE plan_instance_id IS NOT NULL
)
UPDATE public.subscription_invoices invoice
   SET plan_instance_id = NULL
  FROM duplicates
 WHERE duplicates.id = invoice.id
   AND duplicates.position > 1;

CREATE UNIQUE INDEX IF NOT EXISTS uq_subscription_invoice_plan_period
  ON public.subscription_invoices (
    tenant_id, plan_instance_id, billing_period_start, billing_period_end
  );
