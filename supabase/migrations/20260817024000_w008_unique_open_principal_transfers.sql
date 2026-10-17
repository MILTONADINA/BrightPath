-- Serialize owner double-submits at the database boundary. A principal can
-- have only one request that is awaiting review or a scheduled activation.
WITH ranked AS (
  SELECT id,
         ROW_NUMBER() OVER (
           PARTITION BY tenant_id, from_principal_id
           ORDER BY created_at ASC NULLS LAST, id ASC
         ) AS position
    FROM public.principal_transfer_requests
   WHERE status IN ('pending', 'scheduled')
)
UPDATE public.principal_transfer_requests AS request
   SET status = 'rejected',
       updated_at = NOW()
  FROM ranked
 WHERE request.id = ranked.id
   AND ranked.position > 1;

CREATE UNIQUE INDEX IF NOT EXISTS uq_principal_transfer_one_open_source
  ON public.principal_transfer_requests (tenant_id, from_principal_id)
  WHERE status IN ('pending', 'scheduled');
