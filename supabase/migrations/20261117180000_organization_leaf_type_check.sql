-- Feature 62 SC-003: an authorization leaf is only `school`. `group` is the
-- non-leaf root. Existing rows are normalized below, then the check is
-- validated, so every row and every later write is one of those two. Institution taxonomy
-- (UNIVERSITY, TVET, ...) stays on institution_taxonomy_versions, not here.
-- A second schools profile for one organization is already rejected by
-- schools_organization_id_leaf_key.

-- Existing leaf rows carried the school level (secondary, k12, ...) in
-- organizations.type. Copy it to the schools profile where that is empty, then
-- mark every non-group row as a school leaf, so the check can be validated and
-- later updates of old rows are not refused.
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
