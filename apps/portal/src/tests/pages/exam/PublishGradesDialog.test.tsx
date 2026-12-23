import { describe, it, expect, vi } from 'vitest';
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

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean }) => (
    <button data-testid="button" onClick={onClick} disabled={disabled}>{children}</button>
  )
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

import { PublishGradesDialog } from '@/pages/exam/PublishGradesDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('PublishGradesDialog', () => {
  it('renders nothing while closed', () => {
    wrap(<PublishGradesDialog open={false} onOpenChange={vi.fn()} selectedCount={2} isPublishing={false} publishProgress={0} onPublish={vi.fn()} />);
    expect(screen.queryByText('Publish Grades')).toBeNull();
    expect(screen.queryByText('Publish 2 Assessment(s)')).toBeNull();
  });

  it('states the selected count and publishes only when the publish button is clicked', () => {
    const onPublish = vi.fn();
    const onOpenChange = vi.fn();
    wrap(<PublishGradesDialog open={true} onOpenChange={onOpenChange} selectedCount={3} isPublishing={false} publishProgress={0} onPublish={onPublish} />);
    expect(screen.getByText(/You are about to publish 3 assessment\(s\)/)).toBeTruthy();
    expect(onPublish).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onPublish).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Publish 3 Assessment(s)'));
    expect(onPublish).toHaveBeenCalledTimes(1);
  });

  it('shows rounded progress and disables both actions while publishing', () => {
    wrap(<PublishGradesDialog open={true} onOpenChange={vi.fn()} selectedCount={3} isPublishing={true} publishProgress={41.6} onPublish={vi.fn()} />);
    expect(screen.getByText('Publishing... 42%')).toBeTruthy();
    expect(screen.getByText('Cancel').closest('button')).toBeDisabled();
    expect(screen.getByText('Publishing...').closest('button')).toBeDisabled();
  });
});
