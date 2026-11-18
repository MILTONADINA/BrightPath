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

import { AlertDialog, AlertDialogTrigger, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel } from '@/components/ui/alert-dialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AlertDialog', () => {
  it('renders AlertDialog without crashing', () => {
    const { container } = wrap(<AlertDialog><span>content</span></AlertDialog>);
    expect(container).toBeTruthy();
  });

  it('renders AlertDialogTrigger without crashing', () => {
    const { container } = wrap(<AlertDialogTrigger><span>content</span></AlertDialogTrigger>);
    expect(container).toBeTruthy();
  });

  it('renders AlertDialogContent without crashing', () => {
    const { container } = wrap(<AlertDialogContent><span>content</span></AlertDialogContent>);
    expect(container).toBeTruthy();
  });

  it('renders AlertDialogHeader without crashing', () => {
    const { container } = wrap(<AlertDialogHeader><span>content</span></AlertDialogHeader>);
    expect(container).toBeTruthy();
  });

  it('renders AlertDialogTitle without crashing', () => {
    const { container } = wrap(<AlertDialogTitle><span>content</span></AlertDialogTitle>);
    expect(container).toBeTruthy();
  });

  it('renders AlertDialogDescription without crashing', () => {
    const { container } = wrap(<AlertDialogDescription><span>content</span></AlertDialogDescription>);
    expect(container).toBeTruthy();
  });

  it('renders AlertDialogFooter without crashing', () => {
    const { container } = wrap(<AlertDialogFooter><span>content</span></AlertDialogFooter>);
    expect(container).toBeTruthy();
  });

  it('renders AlertDialogAction without crashing', () => {
    const { container } = wrap(<AlertDialogAction><span>content</span></AlertDialogAction>);
    expect(container).toBeTruthy();
  });

  it('renders AlertDialogCancel without crashing', () => {
    const { container } = wrap(<AlertDialogCancel><span>content</span></AlertDialogCancel>);
    expect(container).toBeTruthy();
  });
});
