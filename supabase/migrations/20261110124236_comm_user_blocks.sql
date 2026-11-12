-- BP-COMMS-BLOCK-001 / BP-COMMS-BLOCK-AC-001 (features/feature-09 FR-001).
-- A participant blocks or lifts a block on one other user inside a tenant. Only the
-- blocker can create or lift their own block; the actor comes from the server-derived
-- session, never from the request body. A block is active until lifted; a lift is a
-- versioned compare-and-set update. At most one active block exists per ordered pair,
-- enforced by a partial unique index. Each change writes its audit row in the same
-- transaction (service layer).
BEGIN;

CREATE TABLE IF NOT EXISTS public.comm_user_blocks (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  blocker_id      uuid NOT NULL,
  blockee_id      uuid NOT NULL,
  state           text NOT NULL CHECK (state IN ('active', 'lifted')),
  version         integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  intent_id       uuid NOT NULL,
  request_digest  text NOT NULL CHECK (char_length(request_digest) = 64),
  actor_id        uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comm_user_blocks_not_self_check CHECK (blocker_id <> blockee_id),
  CONSTRAINT comm_user_blocks_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS comm_user_blocks_one_active_idx
  ON public.comm_user_blocks (tenant_id, blocker_id, blockee_id)
  WHERE state = 'active';

CREATE INDEX IF NOT EXISTS comm_user_blocks_pair_idx
  ON public.comm_user_blocks (tenant_id, blockee_id, blocker_id);

-- Client roles get no direct access; the NestJS backend (service_role) is the only
-- reader and writer and predicates every query on tenant.
ALTER TABLE public.comm_user_blocks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS comm_user_blocks_deny_direct ON public.comm_user_blocks;
CREATE POLICY comm_user_blocks_deny_direct ON public.comm_user_blocks
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
