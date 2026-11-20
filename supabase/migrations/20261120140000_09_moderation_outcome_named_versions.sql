-- features/feature-09 FR-009 / BP-BLUEPRINT-0296-R02-AC-001. A successful appeal restores
-- "the appropriate version": the most recent message version that the upheld appeal
-- outcome names. The OUTCOME step therefore records the versions it names, and a
-- restoration records a message_version remedy whose result says whether that version was
-- restored or was not named by the outcome. Steps stay append-only; the new column is
-- written once with the step. No version row is ever created, changed or deleted here.

ALTER TABLE public.comm_moderation_steps
  ADD COLUMN IF NOT EXISTS named_version_ids uuid[] NOT NULL DEFAULT '{}'::uuid[];
ALTER TABLE public.comm_moderation_steps
  DROP CONSTRAINT IF EXISTS comm_moderation_steps_named_versions_check;
ALTER TABLE public.comm_moderation_steps
  ADD CONSTRAINT comm_moderation_steps_named_versions_check
  CHECK (cardinality(named_version_ids) <= 20
         AND (kind = 'OUTCOME' OR cardinality(named_version_ids) = 0));

ALTER TABLE public.comm_moderation_remedies
  DROP CONSTRAINT IF EXISTS comm_moderation_remedies_remedy_kind_check;
ALTER TABLE public.comm_moderation_remedies
  ADD CONSTRAINT comm_moderation_remedies_remedy_kind_check
  CHECK (remedy_kind IN
    ('participant_access', 'message_visibility', 'file_access', 'recipient_relationship',
     'message_version'));
ALTER TABLE public.comm_moderation_remedies
  DROP CONSTRAINT IF EXISTS comm_moderation_remedies_result_check;
ALTER TABLE public.comm_moderation_remedies
  ADD CONSTRAINT comm_moderation_remedies_result_check
  CHECK (result IN
    ('restored', 'not_restored_access_revoked', 'not_restored_not_in_case',
     'not_restored_version_not_named'));
