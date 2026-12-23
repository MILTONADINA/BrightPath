import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, act } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mutateMock = vi.fn();

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

let attachmentsData: any[] = [];
vi.mock('@/hooks/useTvet', () => ({
  useIndustryAttachments: () => ({ data: attachmentsData, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useCreateIndustryAttachment: () => ({ data: [], isLoading: false, error: null, mutate: mutateMock, mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/EmptyState', () => ({
  EmptyState: ({ children, ...props }: any) => <div data-testid="emptystate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

let dialogProps: any = null;
vi.mock('@/pages/tvet/CreateAttachmentDialog', () => ({
  CreateAttachmentDialog: (props: any) => {
    dialogProps = props;
    return <div data-testid="CreateAttachmentDialog">{props.children || 'CreateAttachmentDialog'}</div>;
  }
}));

import IndustryAttachments from '@/pages/tvet/IndustryAttachments';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('IndustryAttachments', () => {
  beforeEach(() => {
    attachmentsData = [];
  });

  it('shows the page header and the no-attachments empty state when there are none', () => {
    const { getByTestId } = wrap(<IndustryAttachments />);
    expect(getByTestId('pageheader')).toHaveAttribute('title', 'Industry Attachments');
    expect(getByTestId('emptystate')).toHaveAttribute('title', 'No industry attachments found');
  });

  it('counts backend "ongoing" status toward the In-Progress KPI and renders the days-remaining badge', () => {
    const future = new Date();
    future.setDate(future.getDate() + 10);
    attachmentsData = [
      {
        id: 'a1',
        company_name: 'Acme Co',
        status: 'ongoing',
        start_date: '2026-01-01',
        end_date: future.toISOString().slice(0, 10),
        students: { first_name: 'Ada', last_name: 'Lovelace' },
      },
    ];

    const { container } = wrap(<IndustryAttachments />);
    const text = container.textContent || '';
    // Days-remaining badge only renders for the real backend status "ongoing".
    expect(text).toContain('days remaining');
    // The status badge shows the raw backend status, not "in_progress".
    expect(text).toContain('ongoing');
    expect(text).not.toContain('in_progress');
  });

  it('drops blank optional fields to undefined so empty supervisor_email never hits @IsEmail', () => {
    mutateMock.mockClear();
    dialogProps = null;
    wrap(<IndustryAttachments />);

    // Fill only the required fields; leave all optional fields blank ("").
    act(() => {
      dialogProps.setFormData({
        student_id: 's1',
        company_name: 'Acme Co',
        company_address: '',
        supervisor_name: '',
        supervisor_phone: '',
        supervisor_email: '',
        start_date: '2026-01-01',
        end_date: '2026-03-01',
      });
    });
    act(() => {
      dialogProps.onCreate();
    });

    expect(mutateMock).toHaveBeenCalledTimes(1);
    const payload = mutateMock.mock.calls[0][0];
    // Blank optionals must be omitted (undefined), not posted as "".
    expect(payload.supervisor_email).toBeUndefined();
    expect(payload.company_address).toBeUndefined();
    expect(payload.supervisor_name).toBeUndefined();
    expect(payload.supervisor_phone).toBeUndefined();
    // Required fields still forwarded.
    expect(payload.student_id).toBe('s1');
    expect(payload.company_name).toBe('Acme Co');
    expect(payload.start_date).toBe('2026-01-01');
    expect(payload.end_date).toBe('2026-03-01');
  });

  it('forwards a supplied supervisor_email unchanged', () => {
    mutateMock.mockClear();
    dialogProps = null;
    wrap(<IndustryAttachments />);

    act(() => {
      dialogProps.setFormData({
        student_id: 's2',
        company_name: 'Beta Ltd',
        company_address: '12 Main St',
        supervisor_name: 'Jane',
        supervisor_phone: '0700000000',
        supervisor_email: 'jane@beta.test',
        start_date: '2026-02-01',
        end_date: '2026-04-01',
      });
    });
    act(() => {
      dialogProps.onCreate();
    });

    const payload = mutateMock.mock.calls[0][0];
    expect(payload.supervisor_email).toBe('jane@beta.test');
    expect(payload.company_address).toBe('12 Main St');
  });
});
