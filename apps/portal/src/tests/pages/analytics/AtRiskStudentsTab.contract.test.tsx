import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AtRiskStudentsTab } from '@/pages/analytics/AtRiskStudentsTab';
import type { StudentRiskScore } from '@/lib/api/analytics';

// analytics-risk.service.ts StudentRiskScore and analytics-risk.util.ts factors.
const score: StudentRiskScore = {
  student_id: 'student-1', student_name: 'Amina Test', risk_score: 80,
  risk_level: 'critical', calculated_at: '2026-10-16T10:00:00Z',
  factors: [
    { factor: 'attendance', weight: 0.5, description: 'Attendance rate 30%' },
    { factor: 'academic', weight: 0.5, description: 'Average grade 10%' },
  ],
};

describe('at-risk student backend factors', () => {
  it('renders only the attendance and academic factors supplied by the backend', () => {
    render(<AtRiskStudentsTab riskScores={[score]} />);
    expect(screen.getByText('Amina Test')).toBeInTheDocument();
    expect(screen.getByText('Attendance rate 30%')).toBeInTheDocument();
    expect(screen.getByText('Average grade 10%')).toBeInTheDocument();
    expect(screen.getByText('80%')).toBeInTheDocument();
    expect(screen.getByText('critical')).toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: 'Assignments' })).not.toBeInTheDocument();
  });
});
