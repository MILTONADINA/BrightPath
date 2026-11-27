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

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, ...props }: any) => <div data-testid="dialog" {...props}>{children}</div>,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/import/ImportWizard', () => ({
  ImportWizard: ({ children, ...props }: any) => <div data-testid="importwizard" {...props}>{children}</div>
}));

import { StaffImportDialog, StudentsImportDialog, PlaceholderImportDialog } from '@/pages/admin/DataToolsImportDialogs';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('StaffImportDialog', () => {
  it('renders StaffImportDialog without crashing', () => {
    const { container } = wrap(<StaffImportDialog open={false} onOpenChange={undefined as any} onImport={undefined as any} onComplete={undefined as any} />);
    expect(container).toBeTruthy();
  });

  it('renders StudentsImportDialog without crashing', () => {
    const { container } = wrap(<StudentsImportDialog open={false} onOpenChange={undefined as any} onImport={undefined as any} onComplete={undefined as any} />);
    expect(container).toBeTruthy();
  });

  it('renders PlaceholderImportDialog without crashing', () => {
    const { container } = wrap(<PlaceholderImportDialog open={false} onOpenChange={undefined as any} importType={undefined as any} />);
    expect(container).toBeTruthy();
  });
});
