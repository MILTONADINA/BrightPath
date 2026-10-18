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
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

vi.mock('@/hooks/useSubjectCatalog', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useSubjectCatalog')>();
  return { ...actual };
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...props }: any) => <button {...props}>{children}</button> }));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span> }));
vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children, ...props }: any) => <td {...props}>{children}</td>,
  TableHead: ({ children, ...props }: any) => <th {...props}>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children, ...props }: any) => <tr {...props}>{children}</tr>,
}));

import { SubjectsTable } from '@/pages/admin/SubjectsTable';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockSubjects = [
  { id: '1', code: 'MATH101', name: 'Mathematics', is_core: true, category: 'Core', description: 'Math subject' },
  { id: '2', code: 'ENG101', name: 'English', is_core: false, category: 'Elective', description: '' },
] as any[];

describe('SubjectsTable', () => {
  it('renders empty state when no subjects', () => {
    const { getByText } = wrap(
      <SubjectsTable subjects={[]} onEdit={vi.fn()} onDelete={vi.fn()} />
    );
    expect(getByText('No subjects found')).toBeTruthy();
  });

  it('renders subjects table when subjects provided', () => {
    const { getByText } = wrap(
      <SubjectsTable subjects={mockSubjects} onEdit={vi.fn()} onDelete={vi.fn()} />
    );
    expect(getByText('Mathematics')).toBeTruthy();
    expect(getByText('English')).toBeTruthy();
  });

  it('shows subject codes', () => {
    const { getByText } = wrap(
      <SubjectsTable subjects={mockSubjects} onEdit={vi.fn()} onDelete={vi.fn()} />
    );
    expect(getByText('MATH101')).toBeTruthy();
  });

  it('shows table headers', () => {
    const { getByText } = wrap(
      <SubjectsTable subjects={mockSubjects} onEdit={vi.fn()} onDelete={vi.fn()} />
    );
    expect(getByText('Code')).toBeTruthy();
    expect(getByText('Name')).toBeTruthy();
  });
});
