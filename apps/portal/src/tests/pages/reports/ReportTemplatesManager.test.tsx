import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';

const h = vi.hoisted(() => ({ templates: [] as Array<Record<string, unknown>> }));

vi.mock('@/hooks/useReportTemplates', () => ({
  useReportTemplates: () => ({ templates: h.templates, isLoading: false, error: null, deleteTemplate: vi.fn(), isDeleting: false })
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

import ReportTemplatesManager from '@/pages/reports/ReportTemplatesManager';

describe('ReportTemplatesManager', () => {
  it('renders without crashing', () => {
    const { container } = render(<><ReportTemplatesManager /></>);
    expect(container).toBeTruthy();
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
