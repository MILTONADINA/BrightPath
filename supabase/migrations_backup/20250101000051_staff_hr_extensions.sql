-- =====================================================
-- Migration #51: Staff HR Extensions
-- =====================================================
-- Description: Staff leave requests and performance reviews
-- Tables: staff_leave_requests, staff_performance_reviews
-- Version: 1.0
-- Date: 2025-01-17
-- =====================================================

-- Staff Leave Requests table
CREATE TABLE staff_leave_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    staff_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    leave_type VARCHAR(50) NOT NULL CHECK (leave_type IN ('annual', 'sick', 'maternity', 'paternity', 'compassionate', 'study', 'unpaid')),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    total_days INTEGER NOT NULL CHECK (total_days > 0),
    reason TEXT NOT NULL,
    supporting_document_url TEXT,
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'canceled')),
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMP WITH TIME ZONE,
    rejection_reason TEXT,
    handover_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    CHECK (end_date >= start_date)
);

CREATE INDEX idx_staff_leave_requests_tenant ON staff_leave_requests(tenant_id);
CREATE INDEX idx_staff_leave_requests_staff ON staff_leave_requests(staff_id);
CREATE INDEX idx_staff_leave_requests_status ON staff_leave_requests(status);
CREATE INDEX idx_staff_leave_requests_dates ON staff_leave_requests(start_date, end_date);

COMMENT ON TABLE staff_leave_requests IS 'Staff leave request and approval tracking';

-- Staff Performance Reviews table
CREATE TABLE staff_performance_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    staff_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
    review_period_start DATE NOT NULL,
    review_period_end DATE NOT NULL,
    review_date DATE NOT NULL,
    reviewer_id UUID NOT NULL REFERENCES users(id),
    overall_rating DECIMAL(3, 2) CHECK (overall_rating >= 1 AND overall_rating <= 5),
    performance_criteria JSONB,
    strengths TEXT,
    areas_for_improvement TEXT,
    goals_achieved TEXT,
    goals_next_period TEXT,
    training_recommendations TEXT,
    reviewer_comments TEXT,
    staff_comments TEXT,
    staff_acknowledged_at TIMESTAMP WITH TIME ZONE,
    status VARCHAR(50) DEFAULT 'draft' CHECK (status IN ('draft', 'completed', 'staff_reviewed', 'final')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    CHECK (review_period_end >= review_period_start)
);

CREATE INDEX idx_staff_performance_reviews_tenant ON staff_performance_reviews(tenant_id);
CREATE INDEX idx_staff_performance_reviews_staff ON staff_performance_reviews(staff_id);
CREATE INDEX idx_staff_performance_reviews_reviewer ON staff_performance_reviews(reviewer_id);
CREATE INDEX idx_staff_performance_reviews_period ON staff_performance_reviews(review_period_start, review_period_end);

COMMENT ON TABLE staff_performance_reviews IS 'Annual/periodic performance reviews for staff';
COMMENT ON COLUMN staff_performance_reviews.performance_criteria IS 'JSON: [{criterion: "Teaching Quality", rating: 4.5, comment: "..."}, ...]';

-- Auto-update triggers
CREATE TRIGGER update_staff_leave_requests_updated_at BEFORE UPDATE ON staff_leave_requests
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_staff_performance_reviews_updated_at BEFORE UPDATE ON staff_performance_reviews
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


