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

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, 'aria-label': ariaLabel, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} aria-label={ariaLabel} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/tooltip', () => ({
  TooltipProvider: ({ children }: any) => <div>{children}</div>,
  Tooltip: ({ children }: any) => <div>{children}</div>,
  TooltipTrigger: ({ children, asChild }: any) => <div>{children}</div>,
  TooltipContent: ({ children }: any) => <div>{children}</div>,
}));

import { StudentActionButtons } from '@/components/students/StudentActionButtons';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('StudentActionButtons', () => {
  const mockOnView = vi.fn();
  const mockOnEdit = vi.fn();
  const mockOnDelete = vi.fn();

  const defaultProps = {
    studentId: 'student-123',
    onView: mockOnView,
    onEdit: mockOnEdit,
    onDelete: mockOnDelete,
    isDeleting: false,
  };

  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it('renders view button', () => {
    wrap(<StudentActionButtons {...defaultProps} />);
    expect(screen.getByLabelText('View details')).toBeTruthy();
  });

  it('renders edit button', () => {
    wrap(<StudentActionButtons {...defaultProps} />);
    expect(screen.getByLabelText('Edit')).toBeTruthy();
  });

  it('renders delete button', () => {
    wrap(<StudentActionButtons {...defaultProps} />);
    expect(screen.getByLabelText('Delete')).toBeTruthy();
  });

  it('calls onView with studentId when view button clicked', () => {
    wrap(<StudentActionButtons {...defaultProps} />);
    fireEvent.click(screen.getByLabelText('View details'));
    expect(mockOnView).toHaveBeenCalledWith('student-123');
  });

  it('calls onEdit with studentId when edit button clicked', () => {
    wrap(<StudentActionButtons {...defaultProps} />);
    fireEvent.click(screen.getByLabelText('Edit'));
    expect(mockOnEdit).toHaveBeenCalledWith('student-123');
  });

  it('calls onDelete with studentId when delete button clicked', () => {
    wrap(<StudentActionButtons {...defaultProps} />);
    fireEvent.click(screen.getByLabelText('Delete'));
    expect(mockOnDelete).toHaveBeenCalledWith('student-123');
  });

  it('disables delete button when isDeleting=true', () => {
    wrap(<StudentActionButtons {...defaultProps} isDeleting={true} />);
    const deleteBtn = screen.getByLabelText('Delete') as HTMLButtonElement;
    expect(deleteBtn.disabled).toBe(true);
  });

  it('does not disable delete button when isDeleting=false', () => {
    wrap(<StudentActionButtons {...defaultProps} />);
    const deleteBtn = screen.getByLabelText('Delete') as HTMLButtonElement;
    expect(deleteBtn.disabled).toBe(false);
  });

  it('tooltip content shows View Details text', () => {
    wrap(<StudentActionButtons {...defaultProps} />);
    expect(screen.getByText('View Details (V)')).toBeTruthy();
  });

  it('tooltip content shows Edit Student text', () => {
    wrap(<StudentActionButtons {...defaultProps} />);
    expect(screen.getByText('Edit Student (E)')).toBeTruthy();
  });

  it('tooltip content shows Delete Student text', () => {
    wrap(<StudentActionButtons {...defaultProps} />);
    expect(screen.getByText('Delete Student')).toBeTruthy();
  });
});
