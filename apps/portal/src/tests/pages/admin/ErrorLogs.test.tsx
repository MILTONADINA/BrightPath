import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';

interface ErrorLogFixture {
  id: string;
  severity: string;
  error_type: string;
  message: string;
  created_at: string;
  resolved: boolean;
  stack_trace?: string | null;
}

const h = vi.hoisted(() => ({
  errors: [] as ErrorLogFixture[],
  isLoading: false,
  error: null as Error | null,
  resolveError: vi.fn(),
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/hooks/useErrorLogs', () => ({
  useErrorLogs: () => ({ errors: h.errors, isLoading: h.isLoading, error: h.error, resolveError: h.resolveError }),
}));

import ErrorLogs from '@/pages/admin/ErrorLogs';

const LOGS: ErrorLogFixture[] = [
  { id: 'e1', severity: 'critical', error_type: 'DbTimeout', message: 'Database timed out', created_at: '2026-03-01T10:00:00Z', resolved: false },
  { id: 'e2', severity: 'high', error_type: 'AuthFail', message: 'Token rejected', created_at: '2026-03-01T09:00:00Z', resolved: true },
];

const statValue = (label: string) => screen.getAllByText(label)[0].parentElement?.parentElement?.textContent;

describe('ErrorLogs', () => {
  beforeEach(() => {
    h.errors = [];
    h.isLoading = false;
    h.error = null;
    h.resolveError.mockReset();
  });

  it('shows a progress indicator while logs load', () => {
    h.isLoading = true;
    render(<ErrorLogs />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('shows "Failed to load" when the log read fails', () => {
    h.error = new Error('denied');
    render(<ErrorLogs />);
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.queryByText('No error logs found')).not.toBeInTheDocument();
  });

  it('shows "No error logs found" when there are no logs', () => {
    render(<ErrorLogs />);
    expect(screen.getByText('No error logs found')).toBeInTheDocument();
    expect(statValue('Total Errors')).toBe('Total Errors0');
  });

  it('counts unresolved critical errors, lists every log and resolves an open one by id', () => {
    h.errors = LOGS;
    render(<ErrorLogs />);
    expect(statValue('Total Errors')).toBe('Total Errors2');
    expect(statValue('Critical')).toBe('Critical1');
    expect(screen.getByText('Database timed out')).toBeInTheDocument();
    expect(screen.getByText('Token rejected')).toBeInTheDocument();
    const resolveButtons = screen.getAllByRole('button', { name: 'Resolve error' });
    expect(resolveButtons).toHaveLength(1);
    fireEvent.click(resolveButtons[0]);
    expect(h.resolveError).toHaveBeenCalledWith('e1');
  });

  it('opens the details dialog for a log', () => {
    h.errors = [{ ...LOGS[0], stack_trace: 'at db.query (db.ts:10)' }];
    render(<ErrorLogs />);
    fireEvent.click(screen.getByRole('button', { name: 'View error details' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Error Details')).toBeInTheDocument();
    expect(within(dialog).getByText('at db.query (db.ts:10)')).toBeInTheDocument();
  });
});
