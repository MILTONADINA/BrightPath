import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

const { fetchSubjectCombinations } = vi.hoisted(() => ({
  fetchSubjectCombinations: vi.fn(),
}));

vi.mock('@/lib/api/institution', () => ({
  fetchSubjectCombinations,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => <button onClick={onClick} disabled={disabled} {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/pages/secondary/SubjectCombinationDialog', () => ({
  SubjectCombinationDialog: (props: any) => <div data-testid="SubjectCombinationDialog">{props.children || 'SubjectCombinationDialog'}</div>
}));

import SubjectCombinations from '@/pages/secondary/SubjectCombinations';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
  );
};

const combo = {
  id: 'c1',
  name: 'Science A',
  code: 'SCA',
  stream: 'science',
  compulsory_subjects: ['Math'],
  elective_subjects: ['Bio'],
  student_count: 12,
};

describe('SubjectCombinations', () => {
  beforeEach(() => {
    fetchSubjectCombinations.mockReset();
  });
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('fetches all streams for the tenant and shows the empty state when there are no combinations', async () => {
    fetchSubjectCombinations.mockResolvedValue([]);
    const { findByText, getByRole } = wrap(<SubjectCombinations />);
    expect(getByRole('heading', { level: 1, name: /Subject Combinations/ })).toBeInTheDocument();
    expect(await findByText('No subject combinations found')).toBeInTheDocument();
    expect(fetchSubjectCombinations).toHaveBeenCalledWith('t1', undefined);
  });

  it('View Students is disabled with a coming-soon tooltip, not a dead control (R29-04 regression)', async () => {
    fetchSubjectCombinations.mockResolvedValue([combo]);
    const { findByText } = wrap(<SubjectCombinations />);
    const viewBtn = (await findByText('View Students')).closest('button') as HTMLButtonElement;
    expect(viewBtn).toBeTruthy();
    expect(viewBtn.disabled).toBe(true);
    expect(viewBtn.getAttribute('title')).toContain('coming soon');
  });
});
