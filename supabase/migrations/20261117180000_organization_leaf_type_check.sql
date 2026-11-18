-- Feature 62 SC-003: an authorization leaf is only `school`. `group` is the
-- non-leaf root. Existing rows are normalized below, then the check is
-- validated, so every row and every later write is one of those two. Institution taxonomy
-- (UNIVERSITY, TVET, ...) stays on institution_taxonomy_versions, not here.
-- A second schools profile for one organization is already rejected by
-- schools_organization_id_leaf_key.
-- Restore path: organizations_type_backup_20261117 holds every normalized row's
--   prior type; restore with an UPDATE from that table in a new migration.

-- Existing leaf rows carried the school level (secondary, k12, ...) in
-- organizations.type. Copy it to the schools profile where that is empty, then
-- mark every non-group row as a school leaf, so the check can be validated and
-- later updates of old rows are not refused.
-- Keep every original value before it is rewritten, so nothing is lost. This
-- is a closed control-plane record (CLAUDE.md rule 5): RLS on, no client grants,
-- read only by operators through the service role.
CREATE TABLE IF NOT EXISTS organizations_type_backup_20261117 (
  organization_id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  original_type varchar(50) NOT NULL,
  backed_up_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE organizations_type_backup_20261117 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON organizations_type_backup_20261117 FROM anon, authenticated;
INSERT INTO organizations_type_backup_20261117 (organization_id, tenant_id, original_type)
SELECT id, tenant_id, type FROM organizations WHERE type NOT IN ('school', 'group')
ON CONFLICT (organization_id) DO NOTHING;

UPDATE schools s
   SET type = o.type
  FROM organizations o
 WHERE s.organization_id = o.id
   AND o.type NOT IN ('school', 'group')
   AND (s.type IS NULL OR s.type = 'k12');

UPDATE organizations SET type = 'school' WHERE type NOT IN ('school', 'group');

ALTER TABLE organizations
  DROP CONSTRAINT IF EXISTS organizations_authorization_type_chk;

ALTER TABLE organizations
  ADD CONSTRAINT organizations_authorization_type_chk
  CHECK (type IN ('school', 'group')) NOT VALID;

ALTER TABLE organizations VALIDATE CONSTRAINT organizations_authorization_type_chk;

COMMENT ON CONSTRAINT organizations_authorization_type_chk ON organizations IS
  'SC-003: authorization type is school (one leaf) or group (not a leaf).';
