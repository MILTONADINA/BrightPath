import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';

interface Log { id: string; error_type: string; message: string; severity?: string; resolved?: boolean; created_at: string }

const state = vi.hoisted(() => ({
  value: { errors: [] as Log[] | undefined, isLoading: false, error: null as Error | null, resolveError: vi.fn() },
}));

vi.mock('@/hooks/useErrorLogs', () => ({ useErrorLogs: () => state.value }));

import ErrorLogsDashboard from '@/pages/admin/ErrorLogsDashboard';

const stat = (t: string) => screen.getAllByText(t)[0].parentElement?.nextElementSibling?.textContent;

describe('ErrorLogsDashboard', () => {
  beforeEach(() => {
    state.value = { errors: [], isLoading: false, error: null, resolveError: vi.fn() };
  });

  it('shows a progress indicator while logs load', () => {
    state.value = { ...state.value, errors: undefined, isLoading: true };
    render(<ErrorLogsDashboard />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('shows the failure title when the logs read fails', () => {
    state.value = { ...state.value, errors: undefined, error: new Error('down') };
    render(<ErrorLogsDashboard />);
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.queryByText('Total Errors')).toBeNull();
  });

  it('shows "No errors" with a zero total when the log is empty', () => {
    render(<ErrorLogsDashboard />);
    expect(screen.getByText('No errors')).toBeInTheDocument();
    expect(stat('Total Errors')).toBe('0');
  });

  it('counts unresolved/critical/high errors and resolves only open rows, by id', () => {
    state.value = {
      ...state.value,
      errors: [
        { id: 'e1', error_type: 'DbTimeout', message: 'pool exhausted', severity: 'critical', resolved: false, created_at: '2026-03-01T08:00:00Z' },
        { id: 'e2', error_type: 'RateLimit', message: 'too many', severity: 'high', resolved: true, created_at: '2026-03-01T09:00:00Z' },
      ],
    };
    render(<ErrorLogsDashboard />);
    expect(stat('Total Errors')).toBe('2');
    expect(stat('Unresolved')).toBe('1');
    expect(stat('Critical')).toBe('1');
    expect(stat('High')).toBe('1');
    expect(within(screen.getByRole('row', { name: /RateLimit/ })).getByText('Resolved')).toBeInTheDocument();
    expect(within(screen.getByRole('row', { name: /RateLimit/ })).queryByRole('button')).toBeNull();
    fireEvent.click(within(screen.getByRole('row', { name: /DbTimeout/ })).getByRole('button', { name: 'Resolve error' }));
    expect(state.value.resolveError).toHaveBeenCalledWith('e1');
  });
});
