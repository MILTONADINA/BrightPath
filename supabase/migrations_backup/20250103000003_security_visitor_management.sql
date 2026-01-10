-- Security and Visitor Management Tables
-- Migration: 20250103000003_security_visitor_management.sql
-- Purpose: Tables for visitor tracking, gate passes, and security incidents

-- Visitor Logs Table
CREATE TABLE IF NOT EXISTS visitor_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  visitor_name TEXT NOT NULL,
  visitor_phone TEXT,
  visitor_email TEXT,
  visitor_id_type TEXT, -- national_id, passport, drivers_license
  visitor_id_number TEXT,
  company_name TEXT,
  purpose TEXT NOT NULL,
  visiting TEXT NOT NULL, -- person or department being visited
  badge_number TEXT,
  vehicle_registration TEXT,
  check_in_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  check_out_time TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'checked_in', -- checked_in, checked_out, denied
  escorted_by UUID REFERENCES staff(id),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Gate Passes Table
CREATE TABLE IF NOT EXISTS gate_passes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  student_id UUID REFERENCES students(id),
  staff_id UUID REFERENCES staff(id),
  pass_type TEXT NOT NULL, -- day_pass, weekend, week, special
  reason TEXT NOT NULL,
  destination TEXT,
  guardian_name TEXT,
  guardian_phone TEXT,
  valid_from DATE NOT NULL,
  valid_until DATE NOT NULL,
  exit_time TIMESTAMPTZ,
  return_time TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'pending', -- pending, approved, rejected, used, expired
  requested_by UUID REFERENCES users(id),
  approved_by UUID REFERENCES users(id),
  approved_at TIMESTAMPTZ,
  security_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT pass_person_check CHECK (
    (student_id IS NOT NULL AND staff_id IS NULL) OR 
    (student_id IS NULL AND staff_id IS NOT NULL)
  )
);

-- Security Incidents Table
CREATE TABLE IF NOT EXISTS security_incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  incident_type TEXT NOT NULL, -- theft, trespass, vandalism, fire, medical, other
  severity TEXT NOT NULL DEFAULT 'low', -- low, medium, high, critical
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  location TEXT NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL,
  reported_by UUID REFERENCES users(id),
  witnesses TEXT[], -- array of witness names
  persons_involved TEXT[], -- array of involved persons
  action_taken TEXT,
  status TEXT NOT NULL DEFAULT 'open', -- open, investigating, resolved, closed
  resolution TEXT,
  resolved_at TIMESTAMPTZ,
  resolved_by UUID REFERENCES users(id),
  attachments JSONB DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Patrol Rounds Table
CREATE TABLE IF NOT EXISTS patrol_rounds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  guard_id UUID NOT NULL REFERENCES staff(id),
  route_name TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'in_progress', -- in_progress, completed, abandoned
  checkpoints JSONB DEFAULT '[]', -- array of {checkpoint_name, checked_at, notes}
  issues_found TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_visitor_logs_tenant ON visitor_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_visitor_logs_status ON visitor_logs(status);
CREATE INDEX IF NOT EXISTS idx_visitor_logs_check_in ON visitor_logs(check_in_time);
CREATE INDEX IF NOT EXISTS idx_gate_passes_tenant ON gate_passes(tenant_id);
CREATE INDEX IF NOT EXISTS idx_gate_passes_status ON gate_passes(status);
CREATE INDEX IF NOT EXISTS idx_gate_passes_student ON gate_passes(student_id);
CREATE INDEX IF NOT EXISTS idx_security_incidents_tenant ON security_incidents(tenant_id);
CREATE INDEX IF NOT EXISTS idx_security_incidents_status ON security_incidents(status);
CREATE INDEX IF NOT EXISTS idx_patrol_rounds_tenant ON patrol_rounds(tenant_id);
CREATE INDEX IF NOT EXISTS idx_patrol_rounds_guard ON patrol_rounds(guard_id);

-- RLS Policies
ALTER TABLE visitor_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE gate_passes ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE patrol_rounds ENABLE ROW LEVEL SECURITY;

CREATE POLICY visitor_logs_tenant_policy ON visitor_logs
  USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));
  
CREATE POLICY gate_passes_tenant_policy ON gate_passes
  USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));
  
CREATE POLICY security_incidents_tenant_policy ON security_incidents
  USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));
  
CREATE POLICY patrol_rounds_tenant_policy ON patrol_rounds
  USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

-- Triggers for updated_at
CREATE OR REPLACE FUNCTION update_security_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER visitor_logs_updated_at
  BEFORE UPDATE ON visitor_logs
  FOR EACH ROW EXECUTE FUNCTION update_security_updated_at();

CREATE TRIGGER gate_passes_updated_at
  BEFORE UPDATE ON gate_passes
  FOR EACH ROW EXECUTE FUNCTION update_security_updated_at();

CREATE TRIGGER security_incidents_updated_at
  BEFORE UPDATE ON security_incidents
  FOR EACH ROW EXECUTE FUNCTION update_security_updated_at();
