-- Feature 62 SC-003: an authorization leaf is only `school`. `group` is the
-- non-leaf root. Existing rows are not scanned (NOT VALID); every new insert
-- and every update of `type` must be one of those two. Institution taxonomy
-- (UNIVERSITY, TVET, ...) stays on institution_taxonomy_versions, not here.
-- A second schools profile for one organization is already rejected by
-- schools_organization_id_leaf_key.

ALTER TABLE organizations
  DROP CONSTRAINT IF EXISTS organizations_authorization_type_chk;

ALTER TABLE organizations
  ADD CONSTRAINT organizations_authorization_type_chk
  CHECK (type IN ('school', 'group')) NOT VALID;

COMMENT ON CONSTRAINT organizations_authorization_type_chk ON organizations IS
  'SC-003: authorization type is school (one leaf) or group (not a leaf).';
