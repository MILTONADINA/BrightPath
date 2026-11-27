/**
 * Tests for CreateDepartmentDialog component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Mock hooks
const mockCreateDepartment = vi.fn().mockResolvedValue({});
const mockUpdateDepartment = vi.fn().mockResolvedValue({});
vi.mock('@/hooks/queries/useStaff', () => ({
  useCreateDepartment: () => ({
    mutateAsync: mockCreateDepartment,
    isPending: false,
  }),
  useUpdateDepartment: () => ({
    mutateAsync: mockUpdateDepartment,
    isPending: false,
  }),
}));

import { CreateDepartmentDialog } from '@/components/staff/DepartmentDialog';

describe('CreateDepartmentDialog', () => {
  let queryClient: QueryClient;

  const defaultProps = {
    open: true,
    onOpenChange: vi.fn(),
  };

  beforeEach(() => {
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  function renderDialog(props = {}) {
    return render(
      <QueryClientProvider client={queryClient}>
        <MuiThemeProvider theme={lightTheme}>
          <CreateDepartmentDialog {...defaultProps} {...props} />
        </MuiThemeProvider>
      </QueryClientProvider>
    );
  }

  it('renders create mode title when no department provided', () => {
    renderDialog();
    // Title text also appears in submit button, so use getAllByText
    const elements = screen.getAllByText(/Create.*Department/);
    expect(elements.length).toBeGreaterThanOrEqual(1);
  });

  it('renders edit mode title when department provided', () => {
    renderDialog({
      department: { id: 'd1', name: 'Math', code: 'MATH', description: 'Mathematics dept' },
    });
    const elements = screen.getAllByText(/Edit Department|Update.*Department/);
    expect(elements.length).toBeGreaterThanOrEqual(1);
  });

  it('renders form fields', () => {
    renderDialog();
    expect(screen.getByLabelText(/Department Name/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Department Code/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Description/)).toBeInTheDocument();
  });

  it('populates form with department data in edit mode', () => {
    renderDialog({
      department: { id: 'd1', name: 'Science', code: 'SCI', description: 'Science dept' },
    });
    expect(screen.getByDisplayValue('Science')).toBeInTheDocument();
    expect(screen.getByDisplayValue('SCI')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Science dept')).toBeInTheDocument();
  });

  it('allows typing in name field', () => {
    renderDialog();
    const nameInput = screen.getByPlaceholderText(/e.g., Mathematics/);
    fireEvent.change(nameInput, { target: { value: 'History' } });
    expect(screen.getByDisplayValue('History')).toBeInTheDocument();
  });

  it('converts code to uppercase', () => {
    renderDialog();
    const codeInput = screen.getByPlaceholderText(/e.g., MATH/);
    fireEvent.change(codeInput, { target: { value: 'hist' } });
    expect(screen.getByDisplayValue('HIST')).toBeInTheDocument();
  });

  it('calls createMutation on submit for new department', async () => {
    renderDialog();
    const nameInput = screen.getByPlaceholderText(/e.g., Mathematics/);
    const codeInput = screen.getByPlaceholderText(/e.g., MATH/);
    fireEvent.change(nameInput, { target: { value: 'History' } });
    fireEvent.change(codeInput, { target: { value: 'HIST' } });
    fireEvent.submit(nameInput.closest('form')!);
    await waitFor(() => {
      expect(mockCreateDepartment).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'History',
          code: 'HIST',
        })
      );
    });
    // CreateDepartmentDto forbidNonWhitelisted: type/tags must NOT be sent
    // (they would trigger a 400). No inputs render for them.
    const payload = mockCreateDepartment.mock.calls[0][0];
    expect(payload).not.toHaveProperty('type');
    expect(payload).not.toHaveProperty('tags');
  });

  it('calls updateMutation on submit for existing department', async () => {
    renderDialog({
      department: { id: 'd1', name: 'Math', code: 'MATH', description: '' },
    });
    const nameInput = screen.getByDisplayValue('Math');
    fireEvent.change(nameInput, { target: { value: 'Mathematics' } });
    fireEvent.submit(nameInput.closest('form')!);
    await waitFor(() => {
      expect(mockUpdateDepartment).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'd1',
          data: expect.objectContaining({ name: 'Mathematics' }),
        })
      );
    });
  });

  it('does not submit if name is empty', async () => {
    renderDialog();
    const codeInput = screen.getByPlaceholderText(/e.g., MATH/);
    fireEvent.change(codeInput, { target: { value: 'TEST' } });
    fireEvent.submit(codeInput.closest('form')!);
    await waitFor(() => {
      expect(mockCreateDepartment).not.toHaveBeenCalled();
    });
  });

  it('does not submit if code is empty', async () => {
    renderDialog();
    const nameInput = screen.getByPlaceholderText(/e.g., Mathematics/);
    fireEvent.change(nameInput, { target: { value: 'Test Dept' } });
    fireEvent.submit(nameInput.closest('form')!);
    await waitFor(() => {
      expect(mockCreateDepartment).not.toHaveBeenCalled();
    });
  });

  it('calls onOpenChange(false) on cancel click', () => {
    const onOpenChange = vi.fn();
    renderDialog({ onOpenChange });
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows correct submit button text in create mode', () => {
    renderDialog();
    expect(screen.getByRole('button', { name: /Create.*Department/i })).toBeInTheDocument();
  });

  it('shows correct submit button text in edit mode', () => {
    renderDialog({
      department: { id: 'd1', name: 'Math', code: 'MATH' },
    });
    expect(screen.getByRole('button', { name: /Update.*Department/i })).toBeInTheDocument();
  });

  it('resets form when switching from edit to create mode', () => {
    const { rerender } = render(
      <QueryClientProvider client={queryClient}>
        <MuiThemeProvider theme={lightTheme}>
          <CreateDepartmentDialog open={true} onOpenChange={vi.fn()} department={{ id: 'd1', school_id: 's1', name: 'Math', code: 'MATH', description: null, head_id: null, created_at: '', updated_at: '' }} />
        </MuiThemeProvider>
      </QueryClientProvider>
    );
    expect(screen.getByDisplayValue('Math')).toBeInTheDocument();

    rerender(
      <QueryClientProvider client={queryClient}>
        <MuiThemeProvider theme={lightTheme}>
          <CreateDepartmentDialog open={true} onOpenChange={vi.fn()} department={undefined} />
        </MuiThemeProvider>
      </QueryClientProvider>
    );
    expect(screen.queryByDisplayValue('Math')).not.toBeInTheDocument();
  });

  it('renders description as optional', () => {
    renderDialog();
    const descInput = screen.getByPlaceholderText(/Optional description/);
    expect(descInput).toBeInTheDocument();
  });

  it('shows max character hint for code', () => {
    renderDialog();
    expect(screen.getByText(/max 10 characters/)).toBeInTheDocument();
  });
});
