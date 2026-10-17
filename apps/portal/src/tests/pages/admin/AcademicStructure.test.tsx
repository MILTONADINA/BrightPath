import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/academic/AcademicYearsTab', () => ({
  AcademicYearsTab: ({ children, ...props }: any) => <div data-testid="academicyearstab" {...props}>{children}</div>
}));

vi.mock('@/components/academic/TermsTab', () => ({
  TermsTab: ({ children, ...props }: any) => <div data-testid="termstab" {...props}>{children}</div>
}));

vi.mock('@/components/academic/ProgramsTab', () => ({
  ProgramsTab: ({ children, ...props }: any) => <div data-testid="programstab" {...props}>{children}</div>
}));

vi.mock('@/components/academic/ClassSectionsTab', () => ({
  ClassSectionsTab: ({ children, ...props }: any) => <div data-testid="classsectionstab" {...props}>{children}</div>
}));

vi.mock('@/components/academic/CoursesTab', () => ({
  CoursesTab: ({ children, ...props }: any) => <div data-testid="coursestab" {...props}>{children}</div>
}));

vi.mock('@/components/academic/SubjectsTab', () => ({
  SubjectsTab: ({ children, ...props }: any) => <div data-testid="subjectstab" {...props}>{children}</div>
}));

import AcademicStructure from '@/pages/admin/AcademicStructure';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AcademicStructure', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<AcademicStructure />);
    expect(container).toBeTruthy();
  });
});
