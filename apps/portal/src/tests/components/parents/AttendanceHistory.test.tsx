import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';

import { AttendanceHistory } from '@/components/parents/AttendanceHistory';

describe('AttendanceHistory', () => {
  it('renders nothing until a student is selected', () => {
    const { container } = render(<AttendanceHistory studentId="" />);
    expect(container.textContent).toBe('');
    expect(screen.queryByText('Recent Attendance')).not.toBeInTheDocument();
  });

  it('shows the summary cards, progress section and recent-attendance table headers for a selected student', () => {
    render(<AttendanceHistory studentId="id1" />);
    expect(screen.getByText('Attendance Progress')).toBeInTheDocument();
    expect(screen.getByText('Recent Attendance')).toBeInTheDocument();
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('columnheader').map((c) => c.textContent)).toEqual(['Date', 'Session', 'Subject', 'Teacher', 'Status']);
  });
});
