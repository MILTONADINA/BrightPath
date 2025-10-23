-- Create tables for bulk import idempotency and concurrency control

-- Import idempotency keys table (if not exists)
CREATE TABLE IF NOT EXISTS public.import_idempotency_keys (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id UUID NOT NULL,
  idempotency_key TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  result JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tenant_id, idempotency_key)
);

-- Import audit log table (if not exists)
CREATE TABLE IF NOT EXISTS public.import_audit_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id UUID NOT NULL,
  school_id UUID NOT NULL,
  entity_type TEXT NOT NULL,
  imported_by UUID NOT NULL,
  total_rows INTEGER NOT NULL,
  rows_created INTEGER DEFAULT 0,
  rows_updated INTEGER DEFAULT 0,
  rows_failed INTEGER DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('processing', 'completed', 'partial', 'failed')),
  file_hash TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Import concurrency lock table
CREATE TABLE IF NOT EXISTS public.import_locks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tenant_id UUID NOT NULL,
  entity_type TEXT NOT NULL,
  locked_by UUID NOT NULL,
  locked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT now() + interval '30 minutes',
  UNIQUE(tenant_id, entity_type)
);

-- Enable RLS
ALTER TABLE public.import_idempotency_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.import_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.import_locks ENABLE ROW LEVEL SECURITY;

-- RLS Policies for import_idempotency_keys
CREATE POLICY "Users can view their tenant's idempotency keys"
  ON public.import_idempotency_keys
  FOR SELECT
  USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Service role can insert idempotency keys"
  ON public.import_idempotency_keys
  FOR INSERT
  WITH CHECK (true);

-- RLS Policies for import_audit_log
CREATE POLICY "Users can view their tenant's import logs"
  ON public.import_audit_log
  FOR SELECT
  USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Service role can manage import logs"
  ON public.import_audit_log
  FOR ALL
  USING (true);

-- RLS Policies for import_locks
CREATE POLICY "Users can view their tenant's locks"
  ON public.import_locks
  FOR SELECT
  USING (tenant_id IN (SELECT tenant_id FROM profiles WHERE id = auth.uid()));

CREATE POLICY "Service role can manage locks"
  ON public.import_locks
  FOR ALL
  USING (true);

-- Function to acquire import lock
CREATE OR REPLACE FUNCTION public.acquire_import_lock(
  p_tenant_id UUID,
  p_entity_type TEXT,
  p_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_existing_lock import_locks%ROWTYPE;
BEGIN
  -- Clean up expired locks first
  DELETE FROM import_locks
  WHERE expires_at < now();
  
  -- Check for existing lock
  SELECT * INTO v_existing_lock
  FROM import_locks
  WHERE tenant_id = p_tenant_id
    AND entity_type = p_entity_type;
  
  IF FOUND THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Import already in progress for this entity type',
      'locked_by', v_existing_lock.locked_by,
      'locked_at', v_existing_lock.locked_at
    );
  END IF;
  
  -- Acquire lock
  INSERT INTO import_locks (tenant_id, entity_type, locked_by)
  VALUES (p_tenant_id, p_entity_type, p_user_id);
  
  RETURN jsonb_build_object('success', true);
END;
$$;

-- Function to release import lock
CREATE OR REPLACE FUNCTION public.release_import_lock(
  p_tenant_id UUID,
  p_entity_type TEXT,
  p_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  DELETE FROM import_locks
  WHERE tenant_id = p_tenant_id
    AND entity_type = p_entity_type
    AND locked_by = p_user_id;
  
  RETURN FOUND;
END;
$$;

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_import_idempotency_keys_tenant_key 
  ON public.import_idempotency_keys(tenant_id, idempotency_key);

CREATE INDEX IF NOT EXISTS idx_import_audit_log_tenant_entity 
  ON public.import_audit_log(tenant_id, entity_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_import_locks_tenant_entity 
  ON public.import_locks(tenant_id, entity_type);

COMMENT ON TABLE public.import_idempotency_keys IS 'Stores import results for idempotency (prevents duplicate imports)';
COMMENT ON TABLE public.import_audit_log IS 'Audit trail for all bulk import operations';
COMMENT ON TABLE public.import_locks IS 'Concurrency control for bulk imports (prevents overlapping imports)';
COMMENT ON FUNCTION public.acquire_import_lock IS 'Acquires a lock for bulk import operation';
COMMENT ON FUNCTION public.release_import_lock IS 'Releases a lock after import completes';