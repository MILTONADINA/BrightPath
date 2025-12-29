-- =====================================================
-- Migration #43: Disciplinary System Extension
-- =====================================================
-- Description: Formal hearing and sanction tracking for serious disciplinary cases
-- Tables: disciplinary_hearings, disciplinary_sanctions
-- Version: 1.0
-- Date: 2025-01-17
-- =====================================================

-- Disciplinary Hearings table
CREATE TABLE disciplinary_hearings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    incident_id UUID NOT NULL REFERENCES behavior_incidents(id) ON DELETE CASCADE,
    hearing_date DATE NOT NULL,
    hearing_time TIME,
    venue VARCHAR(255),
    panel_members JSONB NOT NULL,
    student_present BOOLEAN DEFAULT FALSE,
    parent_present BOOLEAN DEFAULT FALSE,
    parent_representative VARCHAR(255),
    student_statement TEXT,
    parent_statement TEXT,
    witness_statements JSONB,
    evidence_presented TEXT,
    panel_findings TEXT,
    decision VARCHAR(50) NOT NULL CHECK (decision IN ('dismissed', 'warning', 'suspension', 'expulsion', 'probation', 'community_service', 'counseling_referral')),
    decision_rationale TEXT,
    appeal_deadline DATE,
    is_final BOOLEAN DEFAULT FALSE,
    minutes_document_url TEXT,
    presided_by UUID REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_disciplinary_hearings_tenant ON disciplinary_hearings(tenant_id);
CREATE INDEX idx_disciplinary_hearings_incident ON disciplinary_hearings(incident_id);
CREATE INDEX idx_disciplinary_hearings_date ON disciplinary_hearings(hearing_date DESC);
CREATE INDEX idx_disciplinary_hearings_decision ON disciplinary_hearings(tenant_id, decision);

COMMENT ON TABLE disciplinary_hearings IS 'Formal disciplinary hearings for serious incidents';
COMMENT ON COLUMN disciplinary_hearings.panel_members IS 'JSON array of panel members: [{"name": "...", "role": "..."}, ...]';
COMMENT ON COLUMN disciplinary_hearings.witness_statements IS 'JSON array of witness accounts';

-- Disciplinary Sanctions table
CREATE TABLE disciplinary_sanctions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    incident_id UUID NOT NULL REFERENCES behavior_incidents(id) ON DELETE CASCADE,
    hearing_id UUID REFERENCES disciplinary_hearings(id) ON DELETE SET NULL,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    sanction_type VARCHAR(50) NOT NULL CHECK (sanction_type IN ('verbal_warning', 'written_warning', 'detention', 'suspension', 'expulsion', 'community_service', 'counseling', 'behavior_contract', 'fine', 'privilege_loss')),
    duration_days INTEGER CHECK (duration_days > 0),
    start_date DATE NOT NULL,
    end_date DATE,
    conditions TEXT,
    fine_amount DECIMAL(10, 2),
    community_service_hours INTEGER,
    status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'served', 'appealed', 'overturned', 'modified', 'pardoned')),
    served_date DATE,
    appeal_date DATE,
    appeal_outcome VARCHAR(50) CHECK (appeal_outcome IN ('upheld', 'overturned', 'modified', 'pending')),
    appeal_notes TEXT,
    imposed_by UUID REFERENCES users(id),
    parent_notified BOOLEAN DEFAULT FALSE,
    parent_notified_at TIMESTAMP WITH TIME ZONE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    CHECK (end_date IS NULL OR end_date >= start_date)
);

CREATE INDEX idx_disciplinary_sanctions_tenant ON disciplinary_sanctions(tenant_id);
CREATE INDEX idx_disciplinary_sanctions_incident ON disciplinary_sanctions(incident_id);
CREATE INDEX idx_disciplinary_sanctions_hearing ON disciplinary_sanctions(hearing_id);
CREATE INDEX idx_disciplinary_sanctions_student ON disciplinary_sanctions(student_id);
CREATE INDEX idx_disciplinary_sanctions_type ON disciplinary_sanctions(sanction_type);
CREATE INDEX idx_disciplinary_sanctions_status ON disciplinary_sanctions(tenant_id, status);
CREATE INDEX idx_disciplinary_sanctions_active ON disciplinary_sanctions(tenant_id, start_date, end_date) WHERE status = 'active';

COMMENT ON TABLE disciplinary_sanctions IS 'Structured penalties and sanctions for disciplinary incidents';

-- Auto-update triggers
CREATE TRIGGER update_disciplinary_hearings_updated_at BEFORE UPDATE ON disciplinary_hearings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_disciplinary_sanctions_updated_at BEFORE UPDATE ON disciplinary_sanctions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


