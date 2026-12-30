import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

type AuditLog = { id: string; action: string; entity_type: string; entity_id?: string; ip_address?: string; created_at: string };
type Filters = { action?: string; entity_type?: string };

const hook = vi.hoisted(() => ({
  logs: [] as AuditLog[] | undefined,
  isLoading: false,
  error: null as Error | null,
  calls: [] as Filters[],
}));

vi.mock('@/hooks/useAuditLogs', () => ({
  useAuditLogs: (filters: Filters) => {
    hook.calls.push(filters);
    return { logs: hook.logs, isLoading: hook.isLoading, error: hook.error };
  },
}));

import { AuditLogViewer } from '@/components/security/AuditLogViewer';

const created_at = new Date().toISOString();

beforeEach(() => {
  hook.logs = [];
  hook.isLoading = false;
  hook.error = null;
  hook.calls = [];
});

describe('AuditLogViewer', () => {
  it('reads unfiltered logs first', () => {
    render(<AuditLogViewer />);
    expect(screen.getByText('Audit Logs')).toBeInTheDocument();
    expect(hook.calls[0]).toEqual({ action: undefined, entity_type: undefined });
  });

  it('shows a loading message while logs load', () => {
    hook.isLoading = true;
    hook.logs = [{ id: 'l1', action: 'delete', entity_type: 'student', created_at }];
    render(<AuditLogViewer />);
    expect(screen.getByText('Loading audit logs...')).toBeInTheDocument();
    expect(screen.queryByText('delete')).toBeNull();
  });

  it('lists each log with action, entity, entity id and IP when present', () => {
    hook.logs = [
      { id: 'l1', action: 'delete', entity_type: 'student', entity_id: 'stu-42', ip_address: '197.248.1.10', created_at },
      { id: 'l2', action: 'login', entity_type: 'session', created_at },
    ];
    render(<AuditLogViewer />);
    expect(screen.getByText('delete')).toBeInTheDocument();
    expect(screen.getByText('student • stu-42')).toBeInTheDocument();
    expect(screen.getByText('IP: 197.248.1.10')).toBeInTheDocument();
    expect(screen.getByText('login')).toBeInTheDocument();
    expect(screen.getAllByText(/^IP:/)).toHaveLength(1);
  });

  it('forwards the chosen action and entity filters to the audit-log read', async () => {
    render(<AuditLogViewer />);
    const [actionFilter, entityFilter] = screen.getAllByRole('combobox');
    fireEvent.mouseDown(actionFilter);
    fireEvent.click(await screen.findByRole('option', { name: 'Delete' }));
    await waitFor(() => expect(hook.calls[hook.calls.length - 1]).toEqual({ action: 'delete', entity_type: undefined }));
    fireEvent.mouseDown(entityFilter);
    fireEvent.click(await screen.findByRole('option', { name: 'Invoice' }));
    await waitFor(() => expect(hook.calls[hook.calls.length - 1]).toEqual({ action: 'delete', entity_type: 'invoice' }));
  });

  it('shows the error state, not an empty list, when the audit-log read fails', () => {
    hook.error = new Error('audit read failed');
    render(<AuditLogViewer />);
    expect(screen.getByText('Audit logs unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No audit logs match these filters')).toBeNull();
  });

  it('says no logs match when the read returns none', () => {
    render(<AuditLogViewer />);
    expect(screen.getByText('No audit logs match these filters')).toBeInTheDocument();
  });
});
