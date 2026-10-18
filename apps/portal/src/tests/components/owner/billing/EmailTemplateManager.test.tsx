import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && /^[A-Z]/.test(key)) {
      mocked[key] = (props: any) => <svg data-testid={'icon-' + key.toLowerCase()} {...props} />;
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/api/notifications', () => ({
  fetchNotificationTemplates: vi.fn(),
  upsertNotificationTemplate: vi.fn(),
  sendTestNotification: vi.fn()
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: any) => <textarea data-testid="textarea" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

import { EmailTemplateManager } from '@/components/owner/billing/EmailTemplateManager';
import { fetchNotificationTemplates } from '@/lib/api/notifications';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('EmailTemplateManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchNotificationTemplates).mockResolvedValue([] as never);
  });

  it('renders EmailTemplateManager after authoritative hydration', async () => {
    const { container } = wrap(<EmailTemplateManager />);
    expect(container).toBeTruthy();
    expect(await screen.findByText('Customize automated email notifications')).toBeTruthy();
  });

  it('does not collect an external recipient (test always goes to self)', async () => {
    const { container } = wrap(<EmailTemplateManager />);
    await screen.findAllByText('Send Test to Me');
    // The misleading external-recipient input was removed: the backend
    // /notifications/test endpoint only ever sends to the caller.
    expect(container.querySelector('input[type="email"]')).toBeNull();
    expect(container.textContent).toContain('Send Test to Me');
  });

  it('hydrates the editor from a stored tenant template', async () => {
    vi.mocked(fetchNotificationTemplates).mockResolvedValueOnce([{
      id: 'tpl-1', name: 'New Invoice', channel: ['email'], body: 'Stored tenant body',
    }] as never);
    wrap(<EmailTemplateManager />);

    const editors = await screen.findAllByTestId('textarea');
    expect(editors[0]).toHaveProperty('value', 'Stored tenant body');
    expect(screen.queryAllByText('Platform default — not yet customized')).toHaveLength(2);
  });

  it('fails closed when stored templates cannot be read', async () => {
    vi.mocked(fetchNotificationTemplates).mockRejectedValueOnce(new Error('offline'));
    wrap(<EmailTemplateManager />);

    expect(await screen.findByText(/Platform defaults will not be written over them/)).toBeTruthy();
    expect(screen.queryByTestId('textarea')).toBeNull();
    expect(screen.getByText('Save Template')).toHaveProperty('disabled', true);
  });
});
