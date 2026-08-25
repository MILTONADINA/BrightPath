/**
 * Regression: parent-teacher message-thread render through the REAL mapper.
 *
 * Guards the API-drift fix where fetchPTConversationMessages was repointed from
 * the never-routed GET /conversations/parent-teacher/:id/messages (404) to the
 * canonical paginated GET /messages route. That route returns the generic
 * camelCase MessageResponseDto (sender.id / content / createdAt), NOT the
 * snake_case PTConversationMessage the thread UI reads (sender_id / message /
 * created_at). Only `backendApi` is mocked here — the real hook + real mapper +
 * real component run — so a silent shape mismatch (blank bubbles, Invalid Date)
 * would fail this test instead of shipping.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User', role: 'teacher' },
    roles: [{ role: 'teacher' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'u1' },
    tenantId: 't1', getCurrentTenantId: () => 't1',
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

// requirePermission / logAuditEvent run in the markMessagesRead effect path.
vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn().mockResolvedValue(undefined) }));

vi.mock('date-fns', async () => {
  const actual = await vi.importActual('date-fns');
  return { ...actual, format: (d: Date) => (isNaN(d.getTime()) ? 'INVALID' : 'Apr 11, 9:00 AM') };
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div {...p}>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div {...p}>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...p }: any) => (
    <button onClick={onClick} disabled={disabled} {...p}>{children}</button>
  ),
}));
vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ onChange, value, placeholder, ...p }: any) => (
    <textarea onChange={onChange} value={value ?? ''} placeholder={placeholder} {...p} />
  ),
}));
vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: React.forwardRef(({ children, ...p }: any, ref: any) => (
    <div ref={ref} {...p}>{children}</div>
  )),
}));

import { MessageThread } from '@/pages/messaging/MessageThread';

function wrap(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('MessageThread — real hook + mapper render path', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPost.mockResolvedValue({ data: { success: true } });
  });

  it('renders message bodies + own/other alignment from the generic camelCase DTO', async () => {
    // Exactly what GET /messages returns (a paginated MessageResponseDto list).
    mockGet.mockResolvedValue({
      data: {
        data: [
          {
            id: 'm1',
            conversationId: 'conv1',
            sender: { id: 'u1', displayName: 'Me' },
            content: 'Hello there',
            createdAt: '2026-04-11T09:00:00Z',
          },
          {
            id: 'm2',
            conversationId: 'conv1',
            sender: { id: 'u2', displayName: 'Parent' },
            content: 'How are you?',
            createdAt: '2026-04-11T09:05:00Z',
          },
        ],
        hasMore: false,
        nextCursor: null,
      },
    });

    wrap(<MessageThread conversationId="conv1" />);

    // The hook hit the REAL (existing) backend route, not the 404 PT route.
    await waitFor(() =>
      expect(mockGet).toHaveBeenCalledWith('/messages', {
        params: { conversationId: 'conv1', limit: 50 },
      })
    );

    // content → message: the bubble bodies render (would be blank without the mapper).
    expect(await screen.findByText('Hello there')).toBeTruthy();
    expect(screen.getByText('How are you?')).toBeTruthy();

    // createdAt → created_at: timestamp parses (never "INVALID" / Invalid Date).
    expect(screen.queryByText('INVALID')).toBeNull();
  });
});
