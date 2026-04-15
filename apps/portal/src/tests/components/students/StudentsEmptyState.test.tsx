import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant, ...props }: any) => (
    <button onClick={onClick} data-variant={variant} {...props}>{children}</button>
  ),
}));

import { StudentsEmptyState } from '@/components/students/StudentsEmptyState';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('StudentsEmptyState', () => {
  const mockOnAddStudent = vi.fn();
  const mockOnBulkImport = vi.fn();

  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it('renders card container', () => {
    wrap(<StudentsEmptyState onAddStudent={mockOnAddStudent} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows No students yet heading', () => {
    wrap(<StudentsEmptyState onAddStudent={mockOnAddStudent} />);
    expect(screen.getByText('No students yet')).toBeTruthy();
  });

  it('shows manage description when canManage=true', () => {
    wrap(<StudentsEmptyState onAddStudent={mockOnAddStudent} canManage={true} />);
    expect(screen.getByText(/Get started by adding your first student/)).toBeTruthy();
  });

  it('shows no-manage description when canManage=false', () => {
    wrap(<StudentsEmptyState onAddStudent={mockOnAddStudent} canManage={false} />);
    expect(screen.getByText('There are no students in the system yet.')).toBeTruthy();
  });

  it('shows Add First Student button when canManage=true', () => {
    wrap(<StudentsEmptyState onAddStudent={mockOnAddStudent} canManage={true} />);
    expect(screen.getByText('Add First Student')).toBeTruthy();
  });

  it('does not show Add First Student button when canManage=false', () => {
    wrap(<StudentsEmptyState onAddStudent={mockOnAddStudent} canManage={false} />);
    expect(screen.queryByText('Add First Student')).toBeNull();
  });

  it('calls onAddStudent when Add First Student clicked', () => {
    wrap(<StudentsEmptyState onAddStudent={mockOnAddStudent} />);
    fireEvent.click(screen.getByText('Add First Student'));
    expect(mockOnAddStudent).toHaveBeenCalledOnce();
  });

  it('shows Bulk Import button when onBulkImport provided', () => {
    wrap(<StudentsEmptyState onAddStudent={mockOnAddStudent} onBulkImport={mockOnBulkImport} />);
    expect(screen.getByText('Bulk Import')).toBeTruthy();
  });

  it('does not show Bulk Import button when onBulkImport not provided', () => {
    wrap(<StudentsEmptyState onAddStudent={mockOnAddStudent} />);
    expect(screen.queryByText('Bulk Import')).toBeNull();
  });

  it('calls onBulkImport when Bulk Import clicked', () => {
    wrap(<StudentsEmptyState onAddStudent={mockOnAddStudent} onBulkImport={mockOnBulkImport} />);
    fireEvent.click(screen.getByText('Bulk Import'));
    expect(mockOnBulkImport).toHaveBeenCalledOnce();
  });

  it('uses outline variant for Bulk Import button', () => {
    wrap(<StudentsEmptyState onAddStudent={mockOnAddStudent} onBulkImport={mockOnBulkImport} />);
    const bulkBtn = screen.getByText('Bulk Import').closest('button');
    expect(bulkBtn?.getAttribute('data-variant')).toBe('outline');
  });

  it('defaults canManage to true', () => {
    wrap(<StudentsEmptyState onAddStudent={mockOnAddStudent} />);
    expect(screen.getByText('Add First Student')).toBeTruthy();
  });
});
