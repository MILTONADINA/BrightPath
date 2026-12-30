-- Gate [73] part 5 (INV-TENANCY-030, feature 76 FR-008, feature 14 FR-015):
-- guarded history for webhook_outbox.
--
-- Feature 76 data model: webhook_outbox is "Immutable; retention-bounded;
-- inserted in the same transaction as the originating business change", and
-- FR-008 requires explicit payload retention and tenant deletion ("tenant
-- deletion purges immediately"). backend/src/queues/webhook-retention.service.ts
-- performs three writes:
--   purgeExpired  updateMany WHERE expires_at < now AND payload_purged_at IS NULL
--                 SET payload = '{}', payload_purged_at = now
--   purgeExpired  deleteMany WHERE payload_purged_at IS NOT NULL AND no
--                 webhook_deliveries row references the event
--   purgeTenant   deleteMany WHERE tenant_id = <tenant> (after deleting that
--                 tenant's deliveries); it has no caller yet (its own OPEN
--                 QUESTION: no tenant-deletion flow exists).
-- A blanket append-only trigger would break both purges, so this guard admits
-- exactly them and raises for everything else:
--   UPDATE  only payload and payload_purged_at may change, and only as the
--           one-time purge: payload_purged_at NULL -> value, payload -> '{}',
--           on an event whose expires_at is set and earlier than the purge
--           time. Every other column (compared as the whole row in jsonb minus
--           those two, so a later column is immutable by default) never changes.
--   DELETE  (a) retention: the payload is already purged (payload_purged_at set
--           and payload = '{}') and no webhook_deliveries row references the
--           event; or
--           (b) tenant purge: the event's tenant is decommissioned
--           (tenants.status = 'decommissioned' AND is_active = false, the state
--           platform-tenant-decommission.helper.ts writes). Which control-plane
--           operation may purge a tenant is still an open question in FR-008;
--           this is the strictest database-visible precondition the current
--           purgeTenant code can meet.
--   TRUNCATE refused.
--
-- Parent deletes: webhook_outbox cascades from tenants and organizations. A
-- cascaded delete is refused unless rule (a) holds (during a tenant or
-- organization hard delete the parent row is already gone, so (b) cannot hold).
-- This is the accepted feature 14 behaviour (tenant_config_versions and
-- membership_end_events refuse the cascade through their raising trigger); no
-- bypass is added. No backend non-test path hard-deletes a tenant or an
-- organization.
--
-- Static DDL only (no DO, no EXECUTE). No data is changed.
--
-- Restore path: forward-only. To revert, a later migration runs
--   DROP TRIGGER webhook_outbox_history_guard ON public.webhook_outbox;
--   DROP TRIGGER webhook_outbox_no_truncate ON public.webhook_outbox;
--   DROP FUNCTION public.bp_webhook_outbox_history_guard();
-- No table, column or row is altered, so reverting loses no data.
BEGIN;

CREATE OR REPLACE FUNCTION public.bp_webhook_outbox_history_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  changeable CONSTANT text[] := ARRAY['payload', 'payload_purged_at'];
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.payload_purged_at IS NOT NULL
       AND OLD.payload = '{}'::jsonb
       AND NOT EXISTS (
         SELECT 1 FROM public.webhook_deliveries d WHERE d.outbox_id = OLD.id
       ) THEN
      RETURN OLD;
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.tenants t
      WHERE t.id = OLD.tenant_id
        AND t.status = 'decommissioned'
        AND t.is_active IS FALSE
    ) THEN
      RETURN OLD;
    END IF;
    RAISE EXCEPTION 'webhook_outbox.history_guard'
      USING ERRCODE = 'check_violation', DETAIL = 'delete_outside_retention';
  END IF;
  IF TG_OP <> 'UPDATE' THEN
    RAISE EXCEPTION 'webhook_outbox.history_guard'
      USING ERRCODE = 'check_violation', DETAIL = lower(TG_OP) || '_refused';
  END IF;
  IF to_jsonb(NEW) = to_jsonb(OLD) THEN
    RETURN NEW;
  END IF;
  IF (to_jsonb(NEW) - changeable) IS DISTINCT FROM (to_jsonb(OLD) - changeable) THEN
    RAISE EXCEPTION 'webhook_outbox.history_guard'
      USING ERRCODE = 'check_violation', DETAIL = 'event_immutable';
  END IF;
  IF OLD.payload_purged_at IS NOT NULL
     OR NEW.payload_purged_at IS NULL
     OR NEW.payload IS DISTINCT FROM '{}'::jsonb
     OR OLD.expires_at IS NULL
     OR NOT (OLD.expires_at < NEW.payload_purged_at) THEN
    RAISE EXCEPTION 'webhook_outbox.history_guard'
      USING ERRCODE = 'check_violation', DETAIL = 'payload_purge_once';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.bp_webhook_outbox_history_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS webhook_outbox_history_guard ON public.webhook_outbox;
CREATE TRIGGER webhook_outbox_history_guard
  BEFORE UPDATE OR DELETE ON public.webhook_outbox
  FOR EACH ROW EXECUTE FUNCTION public.bp_webhook_outbox_history_guard();

DROP TRIGGER IF EXISTS webhook_outbox_no_truncate ON public.webhook_outbox;
CREATE TRIGGER webhook_outbox_no_truncate
  BEFORE TRUNCATE ON public.webhook_outbox
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_webhook_outbox_history_guard();

COMMIT;
