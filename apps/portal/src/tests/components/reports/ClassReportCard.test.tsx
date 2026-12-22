import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useSearchParams: () => [new URLSearchParams(), vi.fn()],
    useLocation: () => ({
      pathname: '/',
      search: '',
      hash: '',
      state: null,
      key: 'default',
    }),
  };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: {
    log: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: vi.fn(),
}));

vi.mock('@/lib/excel-utils', () => ({
  exportToExcel: vi.fn(),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => (
    <div data-testid="button" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => (
    <div data-testid="label" {...props}>
      {children}
    </div>
  ),
}));

import { ClassReportCard } from '@/components/reports/ClassReportCard';
import {
  buildClassPerformanceExportRows,
  formatScoreRange,
} from '@/components/reports/classReportExport';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );

describe('ClassReportCard', () => {
  it('without a school scope shows the report card with no export and shows no selector error or loading state', () => {
    const { getByText, queryByText } = wrap(<ClassReportCard />);
    expect(getByText('Class Performance Report')).toBeInTheDocument();
    expect(getByText('Class Section')).toBeInTheDocument();
    expect(getByText('Academic Year / Term')).toBeInTheDocument();
    expect(queryByText('Export Report')).not.toBeInTheDocument();
    expect(queryByText('Class sections unavailable')).not.toBeInTheDocument();
    expect(queryByText('Loading report selectors…')).not.toBeInTheDocument();
  });

  it('does not fabricate an inverted score range for an empty class', () => {
    expect(formatScoreRange(null, null)).toBe('No scores');
    expect(formatScoreRange(42, 98)).toBe('42 - 98');
  });

  describe('buildClassPerformanceExportRows', () => {
    // Regression: the API returns profileMap as a plain JSON object,
    // not a Map. The old code called profileMap.get(...) which threw
    // "profileMap.get is not a function" and silently broke Export Report.
    const performanceData = {
      profileMap: { 'p-1': 'Ada Lovelace', 'p-2': 'Grace Hopper' },
      students: [
        { student_id: 's-1', students: { profile_id: 'p-1' } },
        { student_id: 's-2', students: { profile_id: 'p-2' } },
      ],
      grades: [
        {
          score: 88,
          student_id: 's-1',
          assessment_id: 'a-1',
          assessments: { name: 'Midterm' },
        },
        {
          score: 42,
          student_id: 's-2',
          assessment_id: 'a-1',
          assessments: { name: 'Midterm' },
        },
      ],
    };

    it('resolves student names from a plain-object profileMap (not a Map)', () => {
      const rows = buildClassPerformanceExportRows(performanceData);
      expect(rows).toEqual([
        { Student: 'Ada Lovelace', Assessment: 'Midterm', Score: 88 },
        { Student: 'Grace Hopper', Assessment: 'Midterm', Score: 42 },
      ]);
    });

    it('does not throw on a JSON object (proves the Map.get bug is gone)', () => {
      expect(() =>
        buildClassPerformanceExportRows(performanceData),
      ).not.toThrow();
    });

    it('falls back to N/A when a profile id is missing', () => {
      const rows = buildClassPerformanceExportRows({
        profileMap: {},
        students: [{ student_id: 's-9', students: { profile_id: 'missing' } }],
        grades: [
          {
            score: 50,
            student_id: 's-9',
            assessment_id: 'a-9',
            assessments: null,
          },
        ],
      });
      expect(rows).toEqual([{ Student: 'N/A', Assessment: 'N/A', Score: 50 }]);
    });

    it('keeps an unavailable score explicit instead of inventing zero', () => {
      const rows = buildClassPerformanceExportRows({
        profileMap: { 'p-1': 'Ada Lovelace' },
        students: [{ student_id: 's-1', students: { profile_id: 'p-1' } }],
        grades: [
          {
            score: null,
            student_id: 's-1',
            assessment_id: 'a-1',
            assessments: { name: 'Midterm' },
          },
        ],
      });
      expect(rows).toEqual([
        { Student: 'Ada Lovelace', Assessment: 'Midterm', Score: 'N/A' },
      ]);
    });
  });
});
