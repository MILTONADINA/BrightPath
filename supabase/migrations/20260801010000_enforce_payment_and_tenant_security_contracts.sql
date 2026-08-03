-- Reconcile three database contracts already declared by Prisma:
--
-- 1. payment_history.deleted_at is projected by Prisma but absent from the
--    recorded migration history.
-- 2. A payment reference is idempotent within one tenant.
-- 3. A tenant has exactly one tenant-wide security-policy row.
--
-- Existing duplicate financial or security rows cannot be merged safely by a
-- migration. The preflights below report the affected natural key, row count,
-- and row IDs, then abort without modifying any row. This keeps reconciliation
-- an explicit owner decision if production contains conflicting data.

BEGIN;

ALTER TABLE public.payment_history
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ(6);

-- Hold writers out between the duplicate preflight and constraint creation.
-- Adding either UNIQUE constraint requires a table lock in any case; acquiring
-- it explicitly makes the diagnostic deterministic under concurrent traffic.
LOCK TABLE public.payments, public.tenant_security_settings
  IN SHARE ROW EXCLUSIVE MODE;

DO $payment_reference_preflight$
DECLARE
  duplicate_group_count bigint;
  duplicate_groups jsonb;
BEGIN
  SELECT count(*)
  INTO duplicate_group_count
  FROM (
    SELECT 1
    FROM public.payments
    WHERE payment_reference IS NOT NULL
    GROUP BY tenant_id, payment_reference
    HAVING count(*) > 1
  ) AS groups;

  IF duplicate_group_count > 0 THEN
    SELECT jsonb_agg(to_jsonb(duplicate_group))
    INTO duplicate_groups
    FROM (
      SELECT
        tenant_id::text AS tenant_id,
        payment_reference,
        count(*) AS row_count,
        array_agg(id::text ORDER BY id) AS row_ids
      FROM public.payments
      WHERE payment_reference IS NOT NULL
      GROUP BY tenant_id, payment_reference
      HAVING count(*) > 1
      ORDER BY tenant_id, payment_reference
      LIMIT 20
    ) AS duplicate_group;

    RAISE EXCEPTION USING
      ERRCODE = '23505',
      MESSAGE = format(
        'payments has %s duplicate group(s) for (tenant_id, payment_reference)',
        duplicate_group_count
      ),
      DETAIL = format('duplicate_groups_up_to_20=%s', duplicate_groups),
      HINT = 'Select a canonical payment for each reported group before retrying; this migration did not delete or merge any rows.';
  END IF;
END
$payment_reference_preflight$;

DO $tenant_security_preflight$
DECLARE
  duplicate_group_count bigint;
  duplicate_groups jsonb;
BEGIN
  SELECT count(*)
  INTO duplicate_group_count
  FROM (
    SELECT 1
    FROM public.tenant_security_settings
    GROUP BY tenant_id
    HAVING count(*) > 1
  ) AS groups;

  IF duplicate_group_count > 0 THEN
    SELECT jsonb_agg(to_jsonb(duplicate_group))
    INTO duplicate_groups
    FROM (
      SELECT
        tenant_id::text AS tenant_id,
        count(*) AS row_count,
        array_agg(id::text ORDER BY id) AS row_ids
      FROM public.tenant_security_settings
      GROUP BY tenant_id
      HAVING count(*) > 1
      ORDER BY tenant_id
      LIMIT 20
    ) AS duplicate_group;

    RAISE EXCEPTION USING
      ERRCODE = '23505',
      MESSAGE = format(
        'tenant_security_settings has %s duplicate group(s) for tenant_id',
        duplicate_group_count
      ),
      DETAIL = format('duplicate_groups_up_to_20=%s', duplicate_groups),
      HINT = 'Select the authoritative tenant policy row for each reported tenant before retrying; this migration did not delete or merge any rows.';
  END IF;
END
$tenant_security_preflight$;

DO $constraints$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.payments'::regclass
      AND conname = 'uq_payments_tenant_reference'
      AND contype = 'u'
  ) THEN
    ALTER TABLE public.payments
      ADD CONSTRAINT uq_payments_tenant_reference
      UNIQUE (tenant_id, payment_reference);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.tenant_security_settings'::regclass
      AND conname = 'tenant_security_settings_tenant_id_key'
      AND contype = 'u'
  ) THEN
    ALTER TABLE public.tenant_security_settings
      ADD CONSTRAINT tenant_security_settings_tenant_id_key
      UNIQUE (tenant_id);
  END IF;
END
$constraints$;

-- Fail atomically if an existing same-named object has the wrong shape or the
-- column repair did not establish Prisma's exact nullable timestamptz contract.
DO $contract_assertions$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'payment_history'
      AND column_name = 'deleted_at'
      AND data_type = 'timestamp with time zone'
      AND datetime_precision = 6
      AND is_nullable = 'YES'
  ) THEN
    RAISE EXCEPTION
      'payment_history.deleted_at does not match nullable TIMESTAMPTZ(6)';
  END IF;

  IF (
    SELECT array_agg(attribute.attname ORDER BY key.ordinality)
    FROM pg_constraint AS constraint_record
    CROSS JOIN LATERAL unnest(constraint_record.conkey)
      WITH ORDINALITY AS key(attnum, ordinality)
    JOIN pg_attribute AS attribute
      ON attribute.attrelid = constraint_record.conrelid
      AND attribute.attnum = key.attnum
    WHERE constraint_record.conrelid = 'public.payments'::regclass
      AND constraint_record.conname = 'uq_payments_tenant_reference'
      AND constraint_record.contype = 'u'
  ) IS DISTINCT FROM ARRAY['tenant_id', 'payment_reference']::name[] THEN
    RAISE EXCEPTION
      'uq_payments_tenant_reference is absent or has the wrong columns';
  END IF;

  IF (
    SELECT array_agg(attribute.attname ORDER BY key.ordinality)
    FROM pg_constraint AS constraint_record
    CROSS JOIN LATERAL unnest(constraint_record.conkey)
      WITH ORDINALITY AS key(attnum, ordinality)
    JOIN pg_attribute AS attribute
      ON attribute.attrelid = constraint_record.conrelid
      AND attribute.attnum = key.attnum
    WHERE constraint_record.conrelid =
      'public.tenant_security_settings'::regclass
      AND constraint_record.conname =
        'tenant_security_settings_tenant_id_key'
      AND constraint_record.contype = 'u'
  ) IS DISTINCT FROM ARRAY['tenant_id']::name[] THEN
    RAISE EXCEPTION
      'tenant_security_settings_tenant_id_key is absent or has the wrong column';
  END IF;
END
$contract_assertions$;

COMMIT;
