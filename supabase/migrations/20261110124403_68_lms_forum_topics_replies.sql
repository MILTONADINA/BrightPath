-- BPB-LMS-FORUM-MODEL (feature 68): FR-002 / US-68.2 versioned topics with
-- attributable pin/lock transitions and bounded counters; FR-003 / US-68.3
-- versioned replies, endorse/revoke transitions and the protected
-- safeguarding evidence partition. Spec: features/feature-68-lms-forum-model.md.
--
-- Every table carries tenant_id and the ADR-006 leaf organization_id with a
-- composite same-scope FK. Backend (service_role) only: RLS on, static
-- deny-direct policies for anon/authenticated, no DO/EXECUTE loops.
BEGIN;

CREATE TABLE IF NOT EXISTS public.lms_topics (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id      uuid NOT NULL,
  forum_id             uuid NOT NULL REFERENCES public.discussion_forums(id) ON DELETE RESTRICT,
  created_by           uuid NOT NULL,
  current_version      integer NOT NULL DEFAULT 1 CHECK (current_version >= 1),
  pin_state            text NOT NULL DEFAULT 'unpinned' CHECK (pin_state IN ('unpinned','pinned')),
  lock_state           text NOT NULL DEFAULT 'open' CHECK (lock_state IN ('open','locked')),
  moderation_state     text NOT NULL DEFAULT 'visible' CHECK (moderation_state IN ('visible','hidden','removed')),
  state_version        integer NOT NULL DEFAULT 1 CHECK (state_version >= 1),
  create_intent_id     text NOT NULL CHECK (char_length(create_intent_id) BETWEEN 8 AND 128),
  create_effect_digest text NOT NULL CHECK (create_effect_digest ~ '^[0-9a-f]{64}$'),
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_topics_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT lms_topics_create_intent_key UNIQUE (tenant_id, forum_id, create_intent_id),
  CONSTRAINT lms_topics_scope_key UNIQUE (id, tenant_id, organization_id)
);
CREATE INDEX IF NOT EXISTS idx_lms_topics_scope
  ON public.lms_topics (tenant_id, organization_id, forum_id, created_at DESC, id);

CREATE TABLE IF NOT EXISTS public.lms_topic_versions (
  id                            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                     uuid NOT NULL,
  organization_id               uuid NOT NULL,
  topic_id                      uuid NOT NULL,
  version                       integer NOT NULL CHECK (version >= 1),
  title                         text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 300),
  body                          jsonb NOT NULL CHECK (
    jsonb_typeof(body) = 'object' AND body->>'type' = 'doc'
    AND octet_length(body::text) <= 65536),
  author_id                     uuid NOT NULL,
  audience_relationship_version text NOT NULL,
  supersedes_version            integer CHECK (supersedes_version IS NULL OR supersedes_version < version),
  created_at                    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_topic_versions_topic_fk FOREIGN KEY (topic_id, tenant_id, organization_id)
    REFERENCES public.lms_topics (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT lms_topic_versions_topic_version_key UNIQUE (topic_id, version)
);
CREATE INDEX IF NOT EXISTS idx_lms_topic_versions_scope
  ON public.lms_topic_versions (tenant_id, organization_id, topic_id);

CREATE TABLE IF NOT EXISTS public.lms_replies (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL,
  organization_id      uuid NOT NULL,
  topic_id             uuid NOT NULL,
  topic_version        integer NOT NULL CHECK (topic_version >= 1),
  parent_reply_id      uuid,
  created_by           uuid NOT NULL,
  current_version      integer NOT NULL DEFAULT 1 CHECK (current_version >= 1),
  moderation_state     text NOT NULL DEFAULT 'visible' CHECK (moderation_state IN ('visible','hidden','removed')),
  safeguarding_state   text NOT NULL DEFAULT 'none' CHECK (safeguarding_state IN ('none','reported','under_review','closed')),
  appeal_state         text NOT NULL DEFAULT 'none' CHECK (appeal_state IN ('none','open','decided')),
  endorsement_state    text NOT NULL DEFAULT 'none' CHECK (endorsement_state IN ('none','endorsed')),
  endorsed_version     integer,
  state_version        integer NOT NULL DEFAULT 1 CHECK (state_version >= 1),
  create_intent_id     text NOT NULL CHECK (char_length(create_intent_id) BETWEEN 8 AND 128),
  create_effect_digest text NOT NULL CHECK (create_effect_digest ~ '^[0-9a-f]{64}$'),
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_replies_topic_fk FOREIGN KEY (topic_id, tenant_id, organization_id)
    REFERENCES public.lms_topics (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT lms_replies_endorsed_check CHECK (
    (endorsement_state = 'endorsed') = (endorsed_version IS NOT NULL)),
  CONSTRAINT lms_replies_create_intent_key UNIQUE (tenant_id, topic_id, create_intent_id),
  CONSTRAINT lms_replies_scope_key UNIQUE (id, tenant_id, organization_id, topic_id),
  CONSTRAINT lms_replies_leaf_key UNIQUE (id, tenant_id, organization_id)
);
ALTER TABLE public.lms_replies
  DROP CONSTRAINT IF EXISTS lms_replies_parent_fk,
  ADD CONSTRAINT lms_replies_parent_fk FOREIGN KEY (parent_reply_id, tenant_id, organization_id, topic_id)
    REFERENCES public.lms_replies (id, tenant_id, organization_id, topic_id) ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS idx_lms_replies_scope
  ON public.lms_replies (tenant_id, organization_id, topic_id, created_at, id);

CREATE TABLE IF NOT EXISTS public.lms_reply_versions (
  id                            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                     uuid NOT NULL,
  organization_id               uuid NOT NULL,
  reply_id                      uuid NOT NULL,
  version                       integer NOT NULL CHECK (version >= 1),
  body                          jsonb NOT NULL CHECK (
    jsonb_typeof(body) = 'object' AND body->>'type' = 'doc'
    AND octet_length(body::text) <= 65536),
  author_id                     uuid NOT NULL,
  audience_relationship_version text NOT NULL,
  supersedes_version            integer CHECK (supersedes_version IS NULL OR supersedes_version < version),
  created_at                    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_reply_versions_reply_version_key UNIQUE (reply_id, version)
);
ALTER TABLE public.lms_reply_versions
  DROP CONSTRAINT IF EXISTS lms_reply_versions_reply_fk,
  ADD CONSTRAINT lms_reply_versions_reply_fk FOREIGN KEY (reply_id, tenant_id, organization_id)
    REFERENCES public.lms_replies (id, tenant_id, organization_id) ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS idx_lms_reply_versions_scope
  ON public.lms_reply_versions (tenant_id, organization_id, reply_id);

CREATE TABLE IF NOT EXISTS public.lms_contribution_transitions (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL,
  organization_id uuid NOT NULL,
  topic_id        uuid NOT NULL,
  reply_id        uuid,
  reply_version   integer,
  transition      text NOT NULL CHECK (transition IN
    ('pin','unpin','lock','unlock','endorse','revoke_endorsement')),
  from_state      text NOT NULL,
  to_state        text NOT NULL,
  base_version    integer NOT NULL CHECK (base_version >= 1),
  new_version     integer NOT NULL CHECK (new_version > base_version),
  reason          text NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 2000),
  actor_id        uuid NOT NULL,
  authority       text NOT NULL,
  authority_roles text[] NOT NULL DEFAULT '{}',
  intent_id       text NOT NULL CHECK (char_length(intent_id) BETWEEN 8 AND 128),
  effect_digest   text NOT NULL CHECK (effect_digest ~ '^[0-9a-f]{64}$'),
  occurred_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_contribution_transitions_topic_fk FOREIGN KEY (topic_id, tenant_id, organization_id)
    REFERENCES public.lms_topics (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT lms_contribution_transitions_reply_fk FOREIGN KEY (reply_id, tenant_id, organization_id, topic_id)
    REFERENCES public.lms_replies (id, tenant_id, organization_id, topic_id) ON DELETE RESTRICT,
  CONSTRAINT lms_contribution_transitions_reply_check CHECK (
    (transition IN ('endorse','revoke_endorsement')) = (reply_id IS NOT NULL AND reply_version IS NOT NULL)),
  CONSTRAINT lms_contribution_transitions_intent_key UNIQUE (tenant_id, topic_id, intent_id)
);
CREATE INDEX IF NOT EXISTS idx_lms_contribution_transitions_scope
  ON public.lms_contribution_transitions (tenant_id, organization_id, topic_id, occurred_at);

CREATE TABLE IF NOT EXISTS public.lms_topic_counters (
  topic_id        uuid PRIMARY KEY,
  tenant_id       uuid NOT NULL,
  organization_id uuid NOT NULL,
  view_count      integer NOT NULL DEFAULT 0 CHECK (view_count BETWEEN 0 AND 1000000),
  reply_count     integer NOT NULL DEFAULT 0 CHECK (reply_count BETWEEN 0 AND 1000000),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_topic_counters_topic_fk FOREIGN KEY (topic_id, tenant_id, organization_id)
    REFERENCES public.lms_topics (id, tenant_id, organization_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_lms_topic_counters_scope
  ON public.lms_topic_counters (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.lms_topic_view_marks (
  tenant_id       uuid NOT NULL,
  organization_id uuid NOT NULL,
  topic_id        uuid NOT NULL,
  viewer_id       uuid NOT NULL,
  last_counted_at timestamptz NOT NULL,
  PRIMARY KEY (topic_id, viewer_id),
  CONSTRAINT lms_topic_view_marks_topic_fk FOREIGN KEY (topic_id, tenant_id, organization_id)
    REFERENCES public.lms_topics (id, tenant_id, organization_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_lms_topic_view_marks_scope
  ON public.lms_topic_view_marks (tenant_id, organization_id);

-- Protected partition: no route reads or writes it until LB-07/LB-08 approve.
CREATE TABLE IF NOT EXISTS public.lms_safeguarding_evidence_refs (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL,
  organization_id uuid NOT NULL,
  reply_id        uuid NOT NULL,
  evidence_ref    text NOT NULL CHECK (char_length(evidence_ref) BETWEEN 1 AND 256),
  created_by      uuid NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lms_safeguarding_evidence_refs_reply_fk FOREIGN KEY (reply_id, tenant_id, organization_id)
    REFERENCES public.lms_replies (id, tenant_id, organization_id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_lms_safeguarding_evidence_refs_scope
  ON public.lms_safeguarding_evidence_refs (tenant_id, organization_id, reply_id);

ALTER TABLE public.lms_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_topic_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_reply_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_contribution_transitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_topic_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_topic_view_marks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lms_safeguarding_evidence_refs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS lms_topics_deny_direct ON public.lms_topics;
CREATE POLICY lms_topics_deny_direct ON public.lms_topics
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS lms_topic_versions_deny_direct ON public.lms_topic_versions;
CREATE POLICY lms_topic_versions_deny_direct ON public.lms_topic_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS lms_replies_deny_direct ON public.lms_replies;
CREATE POLICY lms_replies_deny_direct ON public.lms_replies
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS lms_reply_versions_deny_direct ON public.lms_reply_versions;
CREATE POLICY lms_reply_versions_deny_direct ON public.lms_reply_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS lms_contribution_transitions_deny_direct ON public.lms_contribution_transitions;
CREATE POLICY lms_contribution_transitions_deny_direct ON public.lms_contribution_transitions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS lms_topic_counters_deny_direct ON public.lms_topic_counters;
CREATE POLICY lms_topic_counters_deny_direct ON public.lms_topic_counters
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS lms_topic_view_marks_deny_direct ON public.lms_topic_view_marks;
CREATE POLICY lms_topic_view_marks_deny_direct ON public.lms_topic_view_marks
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS lms_safeguarding_evidence_refs_deny_direct ON public.lms_safeguarding_evidence_refs;
CREATE POLICY lms_safeguarding_evidence_refs_deny_direct ON public.lms_safeguarding_evidence_refs
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

REVOKE ALL ON public.lms_topics FROM anon, authenticated;
REVOKE ALL ON public.lms_topic_versions FROM anon, authenticated;
REVOKE ALL ON public.lms_replies FROM anon, authenticated;
REVOKE ALL ON public.lms_reply_versions FROM anon, authenticated;
REVOKE ALL ON public.lms_contribution_transitions FROM anon, authenticated;
REVOKE ALL ON public.lms_topic_counters FROM anon, authenticated;
REVOKE ALL ON public.lms_topic_view_marks FROM anon, authenticated;
REVOKE ALL ON public.lms_safeguarding_evidence_refs FROM anon, authenticated;

-- Immutable version and transition logs: service_role may only read/insert.
REVOKE UPDATE, DELETE ON public.lms_topic_versions FROM service_role;
REVOKE UPDATE, DELETE ON public.lms_reply_versions FROM service_role;
REVOKE UPDATE, DELETE ON public.lms_contribution_transitions FROM service_role;

COMMIT;
