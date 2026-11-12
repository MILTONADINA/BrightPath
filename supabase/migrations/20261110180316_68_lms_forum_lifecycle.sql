-- BPB-LMS-FORUM-MODEL (feature 68): FR-001 / US-68.1 forum lifecycle.
-- Spec: features/feature-68-lms-forum-model.md.
--
-- discussion_forums gains a leaf school, an offering anchor, a lifecycle state
-- (default draft: creation never activates), an optimistic version and the
-- create intent. The exactly-one-anchor CHECK is NOT VALID so legacy rows stay
-- readable while every new or updated row must satisfy it. Lifecycle events are
-- append-only in lms_forum_transitions. Backend (service_role) only.
BEGIN;

ALTER TABLE public.discussion_forums
  ADD COLUMN IF NOT EXISTS organization_id uuid,
  ADD COLUMN IF NOT EXISTS course_offering_id uuid REFERENCES public.course_offerings(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS lifecycle_state text NOT NULL DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS lifecycle_version integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS create_intent_id text,
  ADD COLUMN IF NOT EXISTS create_effect_digest text;

ALTER TABLE public.discussion_forums
  DROP CONSTRAINT IF EXISTS discussion_forums_lifecycle_state_check,
  ADD CONSTRAINT discussion_forums_lifecycle_state_check CHECK (
    lifecycle_state IN ('draft','reviewed','active','suspended','closed','superseded')),
  DROP CONSTRAINT IF EXISTS discussion_forums_one_anchor_check,
  ADD CONSTRAINT discussion_forums_one_anchor_check CHECK (
    (course_offering_id IS NOT NULL)::int + (class_id IS NOT NULL)::int = 1) NOT VALID,
  DROP CONSTRAINT IF EXISTS discussion_forums_org_fk,
  ADD CONSTRAINT discussion_forums_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT NOT VALID;

CREATE UNIQUE INDEX IF NOT EXISTS discussion_forums_create_intent_key
  ON public.discussion_forums (tenant_id, organization_id, create_intent_id)
  WHERE create_intent_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_discussion_forums_scope_state
  ON public.discussion_forums (tenant_id, organization_id, lifecycle_state, created_at DESC, id);

CREATE TABLE IF NOT EXISTS public.lms_forum_transitions (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL,
  forum_id          uuid NOT NULL REFERENCES public.discussion_forums(id) ON DELETE RESTRICT,
  transition        text NOT NULL CHECK (transition IN
    ('create','review','publish','suspend','close','supersede','correct')),
  from_state        text,
  to_state          text NOT NULL,
  base_version      integer NOT NULL CHECK (base_version >= 0),
  new_version       integer NOT NULL CHECK (new_version >= 1),
  reason            text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 2000),
  actor_id          uuid NOT NULL,
  authority         text NOT NULL,
  authority_roles   text[] NOT NULL DEFAULT '{}',
  intent_id         text NOT NULL CHECK (char_length(intent_id) BETWEEN 8 AND 128),
  effect_digest     text NOT NULL CHECK (effect_digest ~ '^[0-9a-f]{64}$'),
  occurred_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_forum_transitions_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT lms_forum_transitions_intent_key UNIQUE (tenant_id, forum_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_lms_forum_transitions_forum
  ON public.lms_forum_transitions (tenant_id, forum_id, occurred_at);

ALTER TABLE public.lms_forum_transitions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS lms_forum_transitions_deny_direct ON public.lms_forum_transitions;
CREATE POLICY lms_forum_transitions_deny_direct ON public.lms_forum_transitions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

REVOKE ALL ON public.lms_forum_transitions FROM anon, authenticated;
REVOKE ALL ON public.lms_forum_transitions FROM service_role;
GRANT SELECT, INSERT ON public.lms_forum_transitions TO service_role;

COMMIT;
