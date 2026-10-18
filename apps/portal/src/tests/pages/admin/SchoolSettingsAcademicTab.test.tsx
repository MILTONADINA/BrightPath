import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, isLoading: false }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('@/pages/admin/hooks/useSchoolSettings', () => ({}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div data-testid="cardcontent" {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div data-testid="cardheader" {...p}>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div data-testid="cardtitle" {...p}>{children}</div>,
  CardDescription: ({ children, ...p }: any) => <div data-testid="carddescription" {...p}>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...p }: any) => <button {...p}>{children}</button> }));
vi.mock('@/components/ui/input', () => ({ Input: (p: any) => <input {...p} /> }));
vi.mock('@/components/ui/label', () => ({ Label: ({ children, ...p }: any) => <label {...p}>{children}</label> }));
vi.mock('@/components/shared/LoadingSpinner', () => ({ LoadingSpinner: () => <div data-testid="loadingspinner" /> }));

import { SchoolSettingsAcademicTab } from '@/pages/admin/SchoolSettingsAcademicTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockTerms = [
  { termNumber: 1, name: 'Term 1', startDate: '2025-01-01', endDate: '2025-04-30' },
  { termNumber: 2, name: 'Term 2', startDate: '2025-05-01', endDate: '2025-08-31' },
  { termNumber: 3, name: 'Term 3', startDate: '2025-09-01', endDate: '2025-12-31' },
];

describe('SchoolSettingsAcademicTab', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <SchoolSettingsAcademicTab
        isLoadingAcademic={false}
        isSaving={false}
        academicYearName="2025/2026"
        setAcademicYearName={vi.fn()}
        terms={mockTerms}
        setTerms={vi.fn()}
        handleUpdateCalendar={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('shows loading spinner when isLoadingAcademic is true', () => {
    const { getByTestId } = wrap(
      <SchoolSettingsAcademicTab
        isLoadingAcademic={true}
        isSaving={false}
        academicYearName=""
        setAcademicYearName={vi.fn()}
        terms={[]}
        setTerms={vi.fn()}
        handleUpdateCalendar={vi.fn()}
      />
    );
    expect(getByTestId('loadingspinner')).toBeTruthy();
  });

  it('renders Academic Year & Terms heading', () => {
    const { getByText } = wrap(
      <SchoolSettingsAcademicTab
        isLoadingAcademic={false}
        isSaving={false}
        academicYearName="2025/2026"
        setAcademicYearName={vi.fn()}
        terms={mockTerms}
        setTerms={vi.fn()}
        handleUpdateCalendar={vi.fn()}
      />
    );
    expect(getByText('Academic Year & Terms')).toBeTruthy();
  });

  it('renders academic year name input with value', () => {
    const { getByDisplayValue } = wrap(
      <SchoolSettingsAcademicTab
        isLoadingAcademic={false}
        isSaving={false}
        academicYearName="2025/2026"
        setAcademicYearName={vi.fn()}
        terms={mockTerms}
        setTerms={vi.fn()}
        handleUpdateCalendar={vi.fn()}
      />
    );
    expect(getByDisplayValue('2025/2026')).toBeTruthy();
  });

  it('renders all term entries', () => {
    const { getByText, getByDisplayValue } = wrap(
      <SchoolSettingsAcademicTab
        isLoadingAcademic={false}
        isSaving={false}
        academicYearName="2025/2026"
        setAcademicYearName={vi.fn()}
        terms={mockTerms}
        setTerms={vi.fn()}
        handleUpdateCalendar={vi.fn()}
      />
    );
    expect(getByText('Term 1')).toBeTruthy();
    expect(getByText('Term 2')).toBeTruthy();
    expect(getByText('Term 3')).toBeTruthy();
    expect(getByDisplayValue('3 terms per year')).toBeTruthy();
  });

  it('renders Update Academic Calendar button', () => {
    const { getByText } = wrap(
      <SchoolSettingsAcademicTab
        isLoadingAcademic={false}
        isSaving={false}
        academicYearName="2025/2026"
        setAcademicYearName={vi.fn()}
        terms={mockTerms}
        setTerms={vi.fn()}
        handleUpdateCalendar={vi.fn()}
      />
    );
    expect(getByText('Update Academic Calendar')).toBeTruthy();
  });

  it('renders Updating... when isSaving', () => {
    const { getByText } = wrap(
      <SchoolSettingsAcademicTab
        isLoadingAcademic={false}
        isSaving={true}
        academicYearName="2025/2026"
        setAcademicYearName={vi.fn()}
        terms={mockTerms}
        setTerms={vi.fn()}
        handleUpdateCalendar={vi.fn()}
      />
    );
    expect(getByText('Updating...')).toBeTruthy();
  });
});
