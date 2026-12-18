import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';

import { ReportCardTemplatePreview } from '@/pages/analytics/ReportCardTemplatePreview';

describe('ReportCardTemplatePreview', () => {
  it('shows the template title, student header fields and the sample academic performance table', () => {
    render(<ReportCardTemplatePreview />);
    expect(screen.getByText('Report Card Template')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'School Name' })).toBeInTheDocument();
    expect(screen.getByText('Admission No:')).toBeInTheDocument();
    const table = screen.getByRole('table');
    expect(within(table).getAllByRole('columnheader').map((c) => c.textContent)).toEqual(['Subject', 'Score', 'Grade']);
    const rows = within(table).getAllByRole('row');
    expect(rows[1]).toHaveTextContent('Mathematics85A');
    expect(rows[2]).toHaveTextContent('Science78B+');
    expect(screen.getByText('95% (19/20 days)')).toBeInTheDocument();
  });
});
