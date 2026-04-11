import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1' }, hasRole: () => false }),
}));

vi.mock('@/lib/production-logger', () => ({ default: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => (
    <div data-testid="dialog" data-open={String(open)}>{children}</div>
  ),
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div data-testid="dialog-footer">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div data-testid="dialog-title">{children}</div>,
  DialogTrigger: ({ children }: any) => <div data-testid="dialog-trigger">{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type }: any) => (
    <button onClick={onClick} disabled={disabled} type={type}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, value, onChange, type, required, placeholder }: any) => (
    <input
      id={id}
      value={value}
      onChange={onChange}
      type={type}
      required={required}
      placeholder={placeholder}
      data-testid={`input-${id}`}
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange }: any) => (
    <div data-testid="select">{children}</div>
  ),
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <div>{placeholder}</div>,
}));

vi.mock('@mui/material/Box', () => ({
  default: ({ children, component: C = 'div', ...props }: any) => <C {...props}>{children}</C>,
}));

vi.mock('@mui/icons-material/Add', () => ({ default: () => <span data-testid="add-icon" /> }));

import { ExamSlotDialog } from '@/pages/exam/ExamSlotDialog';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={makeQC()}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

const baseFormData = {
  course_id: '',
  exam_date: '',
  start_time: '',
  end_time: '',
  venue: '',
  invigilator_id: '',
  term_id: '',
};

const baseProps = {
  open: false,
  onOpenChange: vi.fn(),
  editingExam: false,
  formData: baseFormData,
  setFormData: vi.fn(),
  onSubmit: vi.fn(),
  onOpen: vi.fn(),
  onClose: vi.fn(),
  courses: [{ id: 'c1', code: 'MATH101', name: 'Mathematics' }],
  termName: 'Term 1',
  isPending: false,
};

describe('ExamSlotDialog', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders without crashing', () => {
    render(<ExamSlotDialog {...baseProps} />, { wrapper: Wrapper });
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('renders Add Exam trigger button', () => {
    render(<ExamSlotDialog {...baseProps} />, { wrapper: Wrapper });
    // "Add Exam" appears in trigger button and potentially in dialog title — use getAllByText
    expect(screen.getAllByText('Add Exam').length).toBeGreaterThanOrEqual(1);
  });

  it('renders dialog title as "Add Exam" when not editing', () => {
    render(<ExamSlotDialog {...baseProps} open={true} />, { wrapper: Wrapper });
    expect(screen.getByTestId('dialog-title')).toBeTruthy();
    expect(screen.getAllByText('Add Exam').length).toBeGreaterThanOrEqual(1);
  });

  it('renders dialog title as "Edit Exam" when editing', () => {
    render(<ExamSlotDialog {...baseProps} open={true} editingExam={true} />, { wrapper: Wrapper });
    expect(screen.getByTestId('dialog-title').textContent).toBe('Edit Exam');
  });

  it('shows term name in description', () => {
    render(<ExamSlotDialog {...baseProps} open={true} />, { wrapper: Wrapper });
    expect(screen.getByText(/Term 1/)).toBeTruthy();
  });

  it('renders form fields', () => {
    render(<ExamSlotDialog {...baseProps} open={true} />, { wrapper: Wrapper });
    expect(screen.getByTestId('input-exam_date')).toBeTruthy();
    expect(screen.getByTestId('input-start_time')).toBeTruthy();
    expect(screen.getByTestId('input-end_time')).toBeTruthy();
    expect(screen.getByTestId('input-venue')).toBeTruthy();
  });

  it('renders course label', () => {
    render(<ExamSlotDialog {...baseProps} open={true} />, { wrapper: Wrapper });
    expect(screen.getByText('Course *')).toBeTruthy();
  });

  it('shows Cancel and Create buttons', () => {
    render(<ExamSlotDialog {...baseProps} open={true} />, { wrapper: Wrapper });
    expect(screen.getByText('Cancel')).toBeTruthy();
    expect(screen.getByText('Create')).toBeTruthy();
  });

  it('shows "Update" instead of "Create" when editing', () => {
    render(<ExamSlotDialog {...baseProps} open={true} editingExam={true} />, { wrapper: Wrapper });
    expect(screen.getByText('Update')).toBeTruthy();
  });

  it('shows "Saving..." when isPending is true', () => {
    render(<ExamSlotDialog {...baseProps} open={true} isPending={true} />, { wrapper: Wrapper });
    expect(screen.getByText('Saving...')).toBeTruthy();
  });

  it('submit button is disabled when isPending', () => {
    render(<ExamSlotDialog {...baseProps} open={true} isPending={true} />, { wrapper: Wrapper });
    const submitBtn = screen.getByText('Saving...').closest('button');
    expect(submitBtn?.disabled).toBe(true);
  });

  it('calls onClose when Cancel is clicked', () => {
    const onClose = vi.fn();
    render(<ExamSlotDialog {...baseProps} open={true} onClose={onClose} />, { wrapper: Wrapper });
    screen.getByText('Cancel').click();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('calls onOpen when Add Exam trigger clicked', () => {
    const onOpen = vi.fn();
    render(<ExamSlotDialog {...baseProps} onOpen={onOpen} />, { wrapper: Wrapper });
    // Click the first instance which is the trigger button
    screen.getAllByText('Add Exam')[0].click();
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it('renders course options', () => {
    render(<ExamSlotDialog {...baseProps} open={true} />, { wrapper: Wrapper });
    expect(screen.getByText('MATH101 - Mathematics')).toBeTruthy();
  });

  it('updates venue field on change', () => {
    const setFormData = vi.fn();
    render(
      <ExamSlotDialog {...baseProps} open={true} setFormData={setFormData} />,
      { wrapper: Wrapper }
    );
    fireEvent.change(screen.getByTestId('input-venue'), { target: { value: 'Main Hall' } });
    expect(setFormData).toHaveBeenCalledWith({ ...baseFormData, venue: 'Main Hall' });
  });
});
