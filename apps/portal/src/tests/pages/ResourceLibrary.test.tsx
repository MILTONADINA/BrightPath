import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

let mockResourcesError: Error | null = null;
const mockResourcesRefetch = vi.fn();

vi.mock('@/hooks/useSharedResources', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const hookReturn = { resources: [], isLoading: false, logUsage: vi.fn(), mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false };
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    mocked[key] = typeof val === 'function' && key.startsWith('use')
      ? () => ({ ...hookReturn, error: mockResourcesError, refetch: mockResourcesRefetch })
      : val;
  }
  return mocked;
});

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: { title: string; retry: () => void }) => (
    <div><span>{title}</span><button onClick={retry}>Retry</button></div>
  ),
}));

vi.mock('@/components/resources/SharedResourceCard', () => ({ SharedResourceCard: ({ resource }: any) => <div>SharedResourceCard-{resource.id}</div> }));
vi.mock('@/components/resources/ShareResourceDialog', () => ({ ShareResourceDialog: ({ open }: any) => (open ? <div>share-dialog-open</div> : null) }));
vi.mock('@/lib/api/storage', () => ({ createSignedUrl: vi.fn().mockResolvedValue('https://example.com/file') }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div {...props}>{children}</div>,
}));
vi.mock('@/components/ui/input', () => ({ Input: (props: any) => <input {...props} /> }));
vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <button {...props}>{children}</button>,
  SelectValue: (props: any) => <span {...props} />,
}));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children, ...props }: any) => <span {...props}>{children}</span> }));
vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...props }: any) => <button {...props}>{children}</button> }));

vi.mock('@mui/icons-material/Add', () => ({ default: (props: any) => <svg {...props} /> }));
vi.mock('@mui/icons-material/FolderOpen', () => ({ default: (props: any) => <svg {...props} /> }));
vi.mock('@mui/icons-material/Search', () => ({ default: (props: any) => <svg {...props} /> }));
vi.mock('@mui/material/Box', () => ({ default: ({ children, component, ...props }: any) => { const Tag = component || 'div'; return <Tag {...props}>{children}</Tag>; } }));

import ResourceLibrary from '@/pages/ResourceLibrary';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('ResourceLibrary', () => {
  beforeEach(() => {
    mockResourcesError = null;
    mockResourcesRefetch.mockReset();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<ResourceLibrary />);
    expect(container).toBeTruthy();
  });

  it('opens the Share Resource dialog when the CTA is clicked', () => {
    wrap(<ResourceLibrary />);
    expect(screen.queryByText('share-dialog-open')).toBeNull();
    fireEvent.click(screen.getByText('Share Resource'));
    expect(screen.getByText('share-dialog-open')).toBeTruthy();
  });

  it('renders a retryable error instead of an empty library when the read fails', () => {
    mockResourcesError = new Error('resources unavailable');

    wrap(<ResourceLibrary />);

    expect(screen.getByText('Failed to load resources')).toBeTruthy();
    expect(screen.queryByText('No resources found')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(mockResourcesRefetch).toHaveBeenCalledTimes(1);
  });
});
