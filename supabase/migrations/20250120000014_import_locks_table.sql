-- BrightPath / SchoolHub Africa - Import Locks Table
-- Created: 2025-01-20

-- ============================================================================
-- IMPORT LOCKS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS import_locks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    entity_type TEXT NOT NULL,
    locked_by UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    locked_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    UNIQUE(tenant_id, entity_type)
);

CREATE INDEX IF NOT EXISTS idx_import_locks_tenant_entity ON import_locks(tenant_id, entity_type);
CREATE INDEX IF NOT EXISTS idx_import_locks_expires_at ON import_locks(expires_at);

ALTER TABLE import_locks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage import locks in their tenant" ON import_locks
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

