-- =====================================================
-- Migration #44: Alumni Contributions
-- =====================================================
-- Description: Track alumni donations and engagement contributions
-- Tables: alumni_contributions
-- Version: 1.0
-- Date: 2025-01-17
-- =====================================================

-- Alumni Contributions table
CREATE TABLE alumni_contributions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    alumni_id UUID NOT NULL REFERENCES alumni(id) ON DELETE CASCADE,
    contribution_type VARCHAR(50) NOT NULL CHECK (contribution_type IN ('monetary', 'equipment', 'scholarship', 'mentorship', 'guest_lecture', 'internship_offer', 'job_placement', 'facility_improvement', 'other')),
    amount DECIMAL(12, 2) CHECK (amount > 0),
    currency VARCHAR(3) CHECK (currency ~ '^[A-Z]{3}$'),
    description TEXT NOT NULL,
    contribution_date DATE NOT NULL DEFAULT CURRENT_DATE,
    purpose VARCHAR(255),
    beneficiary_student_id UUID REFERENCES students(id) ON DELETE SET NULL,
    beneficiary_program VARCHAR(255),
    is_recurring BOOLEAN DEFAULT FALSE,
    frequency VARCHAR(50) CHECK (frequency IN ('monthly', 'quarterly', 'semi_annual', 'annual')),
    next_contribution_date DATE,
    receipt_issued BOOLEAN DEFAULT FALSE,
    receipt_number VARCHAR(100),
    receipt_url TEXT,
    tax_deductible BOOLEAN DEFAULT FALSE,
    tax_receipt_issued BOOLEAN DEFAULT FALSE,
    payment_method VARCHAR(50) CHECK (payment_method IN ('bank_transfer', 'mobile_money', 'cash', 'check', 'online', 'other')),
    transaction_reference VARCHAR(255),
    acknowledgment_sent BOOLEAN DEFAULT FALSE,
    acknowledgment_date DATE,
    impact_report_sent BOOLEAN DEFAULT FALSE,
    public_acknowledgment BOOLEAN DEFAULT TRUE,
    anonymous BOOLEAN DEFAULT FALSE,
    status VARCHAR(50) DEFAULT 'received' CHECK (status IN ('pledged', 'received', 'processing', 'allocated', 'reported')),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_alumni_contributions_tenant ON alumni_contributions(tenant_id);
CREATE INDEX idx_alumni_contributions_alumni ON alumni_contributions(alumni_id);
CREATE INDEX idx_alumni_contributions_type ON alumni_contributions(contribution_type);
CREATE INDEX idx_alumni_contributions_date ON alumni_contributions(contribution_date DESC);
CREATE INDEX idx_alumni_contributions_recurring ON alumni_contributions(tenant_id) WHERE is_recurring = TRUE;
CREATE INDEX idx_alumni_contributions_amount ON alumni_contributions(tenant_id, amount DESC);
CREATE INDEX idx_alumni_contributions_beneficiary ON alumni_contributions(beneficiary_student_id) WHERE beneficiary_student_id IS NOT NULL;

COMMENT ON TABLE alumni_contributions IS 'Track alumni donations, mentorship, and other contributions';
COMMENT ON COLUMN alumni_contributions.anonymous IS 'If true, donor name not published in acknowledgments';
COMMENT ON COLUMN alumni_contributions.impact_report_sent IS 'Whether donor received report on impact of their contribution';

-- Auto-update trigger
CREATE TRIGGER update_alumni_contributions_updated_at BEFORE UPDATE ON alumni_contributions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


