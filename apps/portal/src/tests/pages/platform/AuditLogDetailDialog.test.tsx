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

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, ...props }: any) => <div data-testid="dialog" {...props}>{children}</div>,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>
}));

import { AuditLogDetailDialog } from '@/pages/platform/AuditLogDetailDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const sampleLog = {
  id: 'log1',
  created_at: '2025-01-15T10:30:00Z',
  action: 'tenant.created',
  entity_type: 'tenant',
  entity_id: 'ent1',
  user_id: 'u1',
  tenant_id: 't1',
  ip_address: '192.168.1.1',
  user_agent: 'Mozilla/5.0',
  old_values: { name: 'Old Name' },
  new_values: { name: 'New Name' },
  metadata: { source: 'admin' }
};

describe('AuditLogDetailDialog', () => {
  it('renders without crashing when selectedLog is null', () => {
    const { container } = wrap(
      <AuditLogDetailDialog selectedLog={null} onClose={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('renders dialog element', () => {
    const { getByTestId } = wrap(
      <AuditLogDetailDialog selectedLog={null} onClose={vi.fn()} />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('shows audit log details title', () => {
    const { getByText } = wrap(
      <AuditLogDetailDialog selectedLog={sampleLog} onClose={vi.fn()} />
    );
    expect(getByText('Audit Log Details')).toBeTruthy();
  });

  it('shows action badge when log is provided', () => {
    const { getByTestId } = wrap(
      <AuditLogDetailDialog selectedLog={sampleLog} onClose={vi.fn()} />
    );
    expect(getByTestId('badge')).toBeTruthy();
  });

  it('shows action value in badge', () => {
    const { getByText } = wrap(
      <AuditLogDetailDialog selectedLog={sampleLog} onClose={vi.fn()} />
    );
    expect(getByText('tenant.created')).toBeTruthy();
  });

  it('shows entity type', () => {
    const { getByText } = wrap(
      <AuditLogDetailDialog selectedLog={sampleLog} onClose={vi.fn()} />
    );
    expect(getByText('tenant')).toBeTruthy();
  });

  it('shows IP address', () => {
    const { getByText } = wrap(
      <AuditLogDetailDialog selectedLog={sampleLog} onClose={vi.fn()} />
    );
    expect(getByText('192.168.1.1')).toBeTruthy();
  });

  it('shows old and new values sections when present', () => {
    const { getByText } = wrap(
      <AuditLogDetailDialog selectedLog={sampleLog} onClose={vi.fn()} />
    );
    expect(getByText('Old Values')).toBeTruthy();
    expect(getByText('New Values')).toBeTruthy();
  });

  it('does not show log details when selectedLog is null', () => {
    const { queryByText } = wrap(
      <AuditLogDetailDialog selectedLog={null} onClose={vi.fn()} />
    );
    expect(queryByText('tenant.created')).toBeNull();
  });
});
