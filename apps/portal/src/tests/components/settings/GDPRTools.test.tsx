import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/utils/download', () => ({ downloadBlob: vi.fn(), downloadDayLabel: () => '2026-12-18' }));
vi.mock('@/lib/api/data-ops', () => ({
  exportTenantBackup: vi.fn(),
  requestDataDeletion: vi.fn(),
}));

import { GDPRTools } from '@/components/settings/GDPRTools';
import { exportTenantBackup, requestDataDeletion } from '@/lib/api/data-ops';
import { downloadBlob } from '@/lib/utils/download';
import { toast } from 'sonner';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })}>{ui}</QueryClientProvider>
);

describe('GDPRTools', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('exports the tenant backup and downloads it as a dated JSON file', async () => {
    vi.mocked(exportTenantBackup).mockResolvedValue({ students: [] });
    wrap(<GDPRTools />);
    fireEvent.click(screen.getByRole('button', { name: /Export All Data/ }));
    await waitFor(() => expect(downloadBlob).toHaveBeenCalledTimes(1));
    expect(exportTenantBackup).toHaveBeenCalledTimes(1);
    expect(vi.mocked(downloadBlob).mock.calls[0][1]).toBe('data-export-2026-12-18.json');
    expect(toast.success).toHaveBeenCalledWith('Data exported successfully');
  });

  it('reports an export failure instead of downloading', async () => {
    vi.mocked(exportTenantBackup).mockRejectedValue(new Error('backup offline'));
    wrap(<GDPRTools />);
    fireEvent.click(screen.getByRole('button', { name: /Export All Data/ }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Export failed: backup offline'));
    expect(downloadBlob).not.toHaveBeenCalled();
  });

  it('keeps the erasure request disabled until the exact confirmation phrase is typed', () => {
    wrap(<GDPRTools />);
    const trigger = screen.getByRole('button', { name: /Request Tenant Erasure/ });
    expect(trigger).toBeDisabled();
    fireEvent.change(screen.getByPlaceholderText('REQUEST TENANT ERASURE'), { target: { value: 'request tenant erasure' } });
    expect(trigger).toBeDisabled();
    fireEvent.change(screen.getByPlaceholderText('REQUEST TENANT ERASURE'), { target: { value: 'REQUEST TENANT ERASURE' } });
    expect(trigger).toBeEnabled();
  });

  it('records the erasure request only after the confirmation dialog is accepted', async () => {
    vi.mocked(requestDataDeletion).mockResolvedValue({ id: 'req1', status: 'pending', requested_at: '2026-12-18T08:00:00Z' });
    wrap(<GDPRTools />);
    fireEvent.change(screen.getByPlaceholderText('REQUEST TENANT ERASURE'), { target: { value: 'REQUEST TENANT ERASURE' } });
    fireEvent.click(screen.getByRole('button', { name: /Request Tenant Erasure/ }));
    expect(await screen.findByText('Are you absolutely sure?')).toBeInTheDocument();
    expect(requestDataDeletion).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Record Erasure Request' }));
    await waitFor(() => expect(requestDataDeletion).toHaveBeenCalledWith({ reason: 'User requested full data deletion' }));
  });
});
