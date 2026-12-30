import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/api/student-portal', () => ({

}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import { StudentMaterialsList } from '@/pages/student/StudentMaterialsList';
import type { CourseMaterial } from '@/lib/api/student-portal';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const material: CourseMaterial = {
  id: 'm1',
  file_name: 'Algebra notes.pdf',
  file_type: 'application/pdf',
  file_size: 2048,
  description: 'Chapter 3 summary',
  created_at: '2026-10-05T09:00:00Z',
  course: { id: 'c1', name: 'Mathematics', code: 'MATH101' },
};

describe('StudentMaterialsList', () => {
  it('lists each material with name, description, course code and size, and downloads that material', () => {
    const onDownload = vi.fn();
    const { getByText } = wrap(<StudentMaterialsList materials={[material]} searchQuery="" courseFilter="all" onDownload={onDownload} />);
    expect(getByText('Algebra notes.pdf')).toBeInTheDocument();
    expect(getByText('Chapter 3 summary')).toBeInTheDocument();
    expect(getByText('MATH101')).toBeInTheDocument();
    expect(getByText('2.0 KB')).toBeInTheDocument();
    fireEvent.click(getByText('Download'));
    expect(onDownload).toHaveBeenCalledTimes(1);
    expect(onDownload).toHaveBeenCalledWith(material);
  });

  it('says no materials are available yet when the unfiltered list is empty', () => {
    const { getByText, queryByText } = wrap(<StudentMaterialsList materials={[]} searchQuery="" courseFilter="all" onDownload={vi.fn()} />);
    expect(getByText('No course materials available yet')).toBeInTheDocument();
    expect(queryByText('No materials match your search')).not.toBeInTheDocument();
  });

  it('says nothing matches when a search or course filter empties the list', () => {
    const { getByText } = wrap(<StudentMaterialsList materials={[]} searchQuery="" courseFilter="c1" onDownload={vi.fn()} />);
    expect(getByText('No materials match your search')).toBeInTheDocument();
  });
});
