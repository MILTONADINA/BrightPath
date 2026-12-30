import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

const fetchMessageTemplates = vi.fn();
const createMessageTemplate = vi.fn();
const updateMessageTemplate = vi.fn();
const deleteMessageTemplate = vi.fn();
vi.mock('@/lib/api/financial', () => ({
  fetchMessageTemplates: (...a: unknown[]) => fetchMessageTemplates(...a),
  createMessageTemplate: (...a: unknown[]) => createMessageTemplate(...a),
  updateMessageTemplate: (...a: unknown[]) => updateMessageTemplate(...a),
  deleteMessageTemplate: (...a: unknown[]) => deleteMessageTemplate(...a),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <div data-testid="textarea" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import { MessageTemplates } from '@/components/communication/MessageTemplates';

const makeQc = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={makeQc()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MessageTemplates', () => {
  beforeEach(() => {
    fetchMessageTemplates.mockReset();
    createMessageTemplate.mockReset();
    updateMessageTemplate.mockReset();
    deleteMessageTemplate.mockReset();
  });

  it('shows a complete page with its labelled edit/delete controls and no partial-page note', async () => {
    fetchMessageTemplates.mockResolvedValue({
      data: [
        { id: 'srv-2', tenant_id: 't1', name: 'Whole List', type: 'email', body: 'B', variables: [], is_default: false, created_at: '2026-01-01' },
      ],
      meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
    });
    wrap(<MessageTemplates />);
    expect(await screen.findByText('Whole List')).toBeInTheDocument();
    expect(screen.getByLabelText('Edit Whole List')).toBeInTheDocument();
    expect(screen.getByLabelText('Delete Whole List')).toBeInTheDocument();
    expect(screen.queryByText(/Showing the newest/)).not.toBeInTheDocument();
  });

  it('says when the loaded page is not the whole template list', async () => {
    fetchMessageTemplates.mockResolvedValue({
      data: [
        { id: 'srv-1', tenant_id: 't1', name: 'Only Shown', type: 'email', body: 'B', variables: [], is_default: false, created_at: '2026-01-01' },
      ],
      meta: { total: 120, limit: 100, hasMore: true, nextCursor: 'cursor-1' },
    });
    wrap(<MessageTemplates />);
    expect(await screen.findByText('Only Shown')).toBeTruthy();
    expect(screen.getByText('Showing the newest 1 of 120 templates.')).toBeTruthy();
  });

  it('loads templates from the backend (not a hardcoded seed)', async () => {
    fetchMessageTemplates.mockResolvedValue({ meta: { total: 1, limit: 100, hasMore: false, nextCursor: null }, data: [
      {
        id: 'srv-1',
        tenant_id: 't1',
        name: 'Server Template',
        type: 'email',
        category: 'Academic',
        subject: 'Hello from server',
        body: 'Dear {parent_name}, welcome.',
        variables: ['parent_name'],
        is_default: false,
        created_at: '2026-01-01',
      },
    ] });

    wrap(<MessageTemplates />);

    // Comes from the backend mock, proving the read is wired.
    expect(await screen.findByText('Server Template')).toBeTruthy();
    expect(fetchMessageTemplates).toHaveBeenCalledTimes(1);

    // The old hardcoded seed must NOT leak through anymore.
    expect(screen.queryByText('Fee Reminder')).toBeNull();
    expect(screen.queryByText('Absence Notification')).toBeNull();
  });

  it('shows nothing seeded when the backend returns no templates', async () => {
    fetchMessageTemplates.mockResolvedValue([]);
    wrap(<MessageTemplates />);
    await waitFor(() => expect(fetchMessageTemplates).toHaveBeenCalled());
    expect(screen.queryByText('Grade Release')).toBeNull();
  });

  it('renders a retryable failure instead of an empty template collection', async () => {
    fetchMessageTemplates.mockRejectedValue(new Error('template read failed'));
    wrap(<MessageTemplates />);
    expect(await screen.findByText('Message templates unavailable')).toBeInTheDocument();
  });
});
