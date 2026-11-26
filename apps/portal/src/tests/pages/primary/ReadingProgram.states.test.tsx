import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/**
 * G5.1 interaction states of /primary/reading: a failed read is an error with a retry,
 * never the empty "No students found" copy (UX_SPEC section 3, Initial/Empty/Rejected).
 */
const readState = vi.hoisted(() => ({
  current: { data: undefined as unknown, isLoading: false, error: null as unknown, refetch: vi.fn() },
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentTenantId: () => 't1' }) }));
vi.mock('@/hooks/useClasses', () => ({ useClasses: () => ({ classes: [] }) }));
vi.mock('@/hooks/usePrimary', () => ({ useReadingLevelsWithStudents: () => readState.current }));
vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  SelectContent: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  SelectItem: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  SelectTrigger: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  SelectValue: () => <span />,
}));

import ReadingProgram from '@/pages/primary/ReadingProgram';

const renderPage = () => render(<MemoryRouter><ReadingProgram /></MemoryRouter>);

describe('ReadingProgram interaction states', () => {
  beforeEach(() => {
    readState.current = { data: undefined, isLoading: false, error: null, refetch: vi.fn() };
  });

  it('shows loading and no empty copy while the read is in flight', () => {
    readState.current.isLoading = true;
    renderPage();
    expect(screen.getByText('Loading...')).toBeTruthy();
    expect(screen.queryByText('No students found')).toBeNull();
  });

  it('shows the empty copy for an authoritative empty read', () => {
    readState.current.data = [];
    renderPage();
    expect(screen.getByText('No students found')).toBeTruthy();
  });

  it('shows an error with retry, not the empty copy, when the read fails', () => {
    readState.current.error = new Error('network down');
    renderPage();
    expect(screen.getByText('Reading progress could not be loaded.')).toBeTruthy();
    expect(screen.queryByText('No students found')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(readState.current.refetch).toHaveBeenCalledTimes(1);
  });
});
