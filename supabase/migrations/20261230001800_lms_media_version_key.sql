-- Feature 69: one version of one material/profile chain is one row. The writer
-- already serialises a chain with an advisory lock; the history read pages by
-- version number and needs the database to hold the same rule. Additive: no row
-- changes. Creating the index fails if duplicate versions already exist.
CREATE UNIQUE INDEX lms_media_representations_version_key
  ON public.lms_media_representations (tenant_id, organization_id, material_id, profile_id, version_no);
