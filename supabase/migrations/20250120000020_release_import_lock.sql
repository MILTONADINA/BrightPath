-- BrightPath / SchoolHub Africa - Release Import Lock Function
-- Created: 2025-01-20

CREATE OR REPLACE FUNCTION release_import_lock(
  p_entity_type TEXT,
  p_tenant_id UUID,
  p_user_id UUID
)
RETURNS JSON AS $$
BEGIN
  DELETE FROM import_locks
  WHERE entity_type = p_entity_type
    AND tenant_id = p_tenant_id
    AND locked_by = p_user_id::UUID;

  RETURN json_build_object('success', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

