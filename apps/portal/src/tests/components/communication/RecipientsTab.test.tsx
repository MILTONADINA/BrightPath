import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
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
    profile: {
      id: 'u1',
      tenant_id: 't1',
      organization_id: 'org-1',
      full_name: 'Test User',
    },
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

const fetchRecipients = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/communication', () => ({
  fetchCommunicationRecipients: (...args: unknown[]) =>
    fetchRecipients(...args),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => (
    <div data-testid="card" {...props}>
      {children}
    </div>
  ),
  CardContent: ({ children, ...props }: any) => (
    <div data-testid="cardcontent" {...props}>
      {children}
    </div>
  ),
  CardHeader: ({ children, ...props }: any) => (
    <div data-testid="cardheader" {...props}>
      {children}
    </div>
  ),
  CardTitle: ({ children, ...props }: any) => (
    <div data-testid="cardtitle" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => (
    <div data-testid="button" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => (
    <div data-testid="input" {...props}>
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

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ children, ...props }: any) => (
    <div data-testid="checkbox" {...props}>
      {children}
    </div>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => (
    <div data-testid="badge" {...props}>
      {children}
    </div>
  ),
}));

import { RecipientsTab } from '@/components/communication/RecipientsTab';

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );

describe('RecipientsTab', () => {
  beforeEach(() => {
    fetchRecipients
      .mockReset()
      .mockImplementation((type: string) =>
        Promise.resolve(
          type === 'students'
            ? [
                {
                  id: 'student-row',
                  recipient_id: 'student-profile',
                  full_name: 'Student Tagged',
                  admission_number: 'ADM-TAG',
                },
              ]
            : type === 'parents'
              ? [
                  {
                    id: 'parent-row',
                    recipient_id: 'parent-profile',
                    full_name: 'Parent Tagged',
                  },
                ]
              : [
                  {
                    id: 'staff-row',
                    recipient_id: 'staff-profile',
                    full_name: 'Staff Tagged',
                    staff_number: 'EMP-TAG',
                  },
                ],
        ),
      );
  });

  it('renders RecipientsTab without crashing', () => {
    const { container } = wrap(<RecipientsTab />);
    expect(container).toBeTruthy();
  });

  it('loads and maps every authoritative recipient directory', async () => {
    wrap(<RecipientsTab />);
    expect(await screen.findByText('Student Tagged')).toBeTruthy();
    expect(screen.getByText('Parent Tagged')).toBeTruthy();
    expect(screen.getByText('Staff Tagged')).toBeTruthy();
    expect(screen.getByText('Recipients (3)')).toBeTruthy();
    expect(fetchRecipients).toHaveBeenCalledTimes(3);
    expect(fetchRecipients).toHaveBeenCalledWith('students', 'org-1');
  });

  it('renders a directory failure instead of a zero-recipient tenant', async () => {
    fetchRecipients.mockRejectedValue(new Error('recipient API offline'));
    wrap(<RecipientsTab />);
    expect(await screen.findByText('Failed to load recipients')).toBeTruthy();
    expect(screen.queryByText('No recipients found.')).toBeNull();
    expect(screen.queryByText('Recipients (0)')).toBeNull();
  });

  it('renders the empty state only after successful empty directories', async () => {
    fetchRecipients.mockResolvedValue([]);
    wrap(<RecipientsTab />);
    await waitFor(() => expect(fetchRecipients).toHaveBeenCalledTimes(3));
    expect(await screen.findByText('No recipients found.')).toBeTruthy();
    expect(screen.queryByText('Failed to load recipients')).toBeNull();
  });
});
