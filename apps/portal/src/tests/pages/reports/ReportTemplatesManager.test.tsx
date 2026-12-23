import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, within } from '@testing-library/react';

const h = vi.hoisted(() => ({ templates: [] as Array<Record<string, unknown>>, deleteTemplate: vi.fn() }));

vi.mock('@/hooks/useReportTemplates', () => ({
  useReportTemplates: () => ({ templates: h.templates, isLoading: false, error: null, deleteTemplate: h.deleteTemplate, isDeleting: false })
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

import ReportTemplatesManager from '@/pages/reports/ReportTemplatesManager';

describe('ReportTemplatesManager', () => {
  it('with no stored templates shows "No templates" and no template rows', () => {
    h.templates = [];
    const { getByText, queryAllByRole } = render(<ReportTemplatesManager />);
    expect(getByText('No templates')).toBeTruthy();
    expect(queryAllByRole('row')).toHaveLength(0);
  });

  it('the row delete button deletes exactly that template id', () => {
    h.deleteTemplate.mockClear();
    h.templates = [
      { id: 'tpl-a', name: 'Term Report', description: 'End of term', report_type: 'academic', is_public: true, created_at: '2026-01-01T00:00:00.000Z' },
      { id: 'tpl-b', name: 'Fee Summary', description: null, report_type: 'financial', is_public: false, created_at: '2026-01-02T00:00:00.000Z' },
    ];
    const { getByText } = render(<ReportTemplatesManager />);
    const row = getByText('Fee Summary').closest('tr');
    expect(row).not.toBeNull();
    fireEvent.click(within(row as HTMLElement).getByRole('button'));
    expect(h.deleteTemplate).toHaveBeenCalledTimes(1);
    expect(h.deleteTemplate).toHaveBeenCalledWith('tpl-b');
  });

  it('renders every template returned by the bounded backend query', () => {
    h.templates = Array.from({ length: 16 }, (_, index) => ({
      id: `template-${index + 1}`,
      name: `Template ${index + 1}`,
      description: null,
      report_type: 'academic',
      is_public: false,
      created_at: '2026-01-01T00:00:00.000Z',
    }));

    const { getByText } = render(<ReportTemplatesManager />);

    expect(getByText('Template 16')).toBeTruthy();
  });
});
