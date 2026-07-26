import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';

vi.mock('@/hooks/useReportTemplates', () => ({
  useReportTemplates: () => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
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
});
