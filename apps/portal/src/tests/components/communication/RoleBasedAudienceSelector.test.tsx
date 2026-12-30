import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'teacher' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' })
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useCommunicationPermissions', () => ({
  useAllowedRecipients: () => ({ data: [{ role: 'teacher', can_send: true, can_broadcast: true, requires_approval: false }] })
}));

vi.mock('@/hooks/useAcademicData', () => ({
  useClassSections: () => ({ data: [{ id: 'c1', name: 'Form 1A' }] })
}));

vi.mock('@/hooks/queries/useStaff', () => ({
  useDepartments: () => ({ data: [{ id: 'd1', name: 'Science Department' }] })
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, value, ...props }: any) => <div data-testid="selectitem" data-value={value} {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ ...props }: any) => <div data-testid="selectvalue" {...props} />
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

import { RoleBasedAudienceSelector } from '@/components/communication/RoleBasedAudienceSelector';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('RoleBasedAudienceSelector', () => {
  const onAudienceChange = vi.fn();

  it('offers every recipient group, applies the teacher "own students" scope and reports no audience before a choice', () => {
    onAudienceChange.mockClear();
    const { getAllByTestId, getByText } = wrap(<RoleBasedAudienceSelector onAudienceChange={onAudienceChange} />);
    const groups = getAllByTestId('selectitem').map((item) => item.getAttribute('data-value'));
    expect(groups).toEqual(['admin', 'principal', 'hod', 'teacher', 'parent', 'student', 'finance', 'exam_officer']);
    expect(getByText('Parents')).toBeTruthy();
    expect(getByText('Your Students Only')).toBeTruthy();
    expect(onAudienceChange).not.toHaveBeenCalled();
  });

  it('renders Send To label', () => {
    const { getByText } = wrap(<RoleBasedAudienceSelector onAudienceChange={onAudienceChange} />);
    expect(getByText('Send To *')).toBeTruthy();
  });

  it('renders role badges for user roles', () => {
    const { getAllByTestId } = wrap(<RoleBasedAudienceSelector onAudienceChange={onAudienceChange} />);
    expect(getAllByTestId('badge').length).toBeGreaterThan(0);
  });

  it('renders the select trigger', () => {
    const { getAllByTestId } = wrap(<RoleBasedAudienceSelector onAudienceChange={onAudienceChange} />);
    expect(getAllByTestId('selecttrigger').length).toBeGreaterThan(0);
  });

  it('shows "Your roles:" text', () => {
    const { getByText } = wrap(<RoleBasedAudienceSelector onAudienceChange={onAudienceChange} />);
    expect(getByText('Your roles:')).toBeTruthy();
  });
});
