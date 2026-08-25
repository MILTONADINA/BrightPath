import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockBackendGet = vi.hoisted(() => vi.fn());

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: mockBackendGet,
    post: vi.fn().mockResolvedValue({ data: { id: 'new-course' } }),
  },
}));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: mockBackendGet,
    post: vi.fn().mockResolvedValue({ data: { id: 'new-course' } }),
  },
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialog-content" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialog-header" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialog-title" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialog-description" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/form', () => ({
  Form: ({ children, ...props }: any) => <div data-testid="form" {...props}>{children}</div>,
  FormField: ({ render, control, name }: any) => {
    const field = { value: '', onChange: vi.fn(), onBlur: vi.fn(), name, ref: vi.fn() };
    return <div data-testid={`form-field-${name}`}>{render({ field })}</div>;
  },
  FormItem: ({ children, ...props }: any) => <div data-testid="form-item" {...props}>{children}</div>,
  FormLabel: ({ children, ...props }: any) => <label data-testid="form-label" {...props}>{children}</label>,
  FormControl: ({ children, ...props }: any) => <div data-testid="form-control" {...props}>{children}</div>,
  FormMessage: (props: any) => <div data-testid="form-message" {...props} />,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange, value }: any) => <div data-testid="select">{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="select-trigger" {...props}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span data-testid="select-value">{placeholder}</span>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="select-content" {...props}>{children}</div>,
  SelectItem: ({ children, value, ...props }: any) => <div data-testid={`select-item-${value}`} {...props}>{children}</div>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, id, type, ...props }: any) => (
    <input data-testid={`input-${id || type || 'field'}`} value={value} onChange={onChange} placeholder={placeholder} type={type} {...props} />
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, ...props }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} type={type} {...props}>{children}</button>
  ),
}));

import { CreateCourseDialog } from '@/components/courses/CreateCourseDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('CreateCourseDialog', () => {
  beforeEach(() => {
    qc.clear();
    mockBackendGet.mockReset();
    mockBackendGet.mockResolvedValue({
      data: { data: [], meta: { total: 0, page: 1, limit: 100, hasMore: false } },
    });
  });

  it('renders the backend program_name as the selector label', async () => {
    mockBackendGet.mockResolvedValueOnce({
      data: {
        data: [{ id: 'program-1', program_name: 'Bachelor of Education' }],
        meta: { total: 1, page: 1, limit: 100, hasMore: false },
      },
    });

    wrap(<CreateCourseDialog open={true} onOpenChange={vi.fn()} />);

    const option = await screen.findByTestId('select-item-program-1');
    expect(option).toHaveTextContent('Bachelor of Education');
  });

  it('renders nothing when open is false', () => {
    const { container } = wrap(<CreateCourseDialog open={false} onOpenChange={vi.fn()} />);
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open is true', () => {
    wrap(<CreateCourseDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows Create New Course title', () => {
    wrap(<CreateCourseDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Create New Course')).toBeTruthy();
  });

  it('shows description text', () => {
    wrap(<CreateCourseDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Add a new course to the curriculum')).toBeTruthy();
  });

  it('renders Course Code form field', () => {
    wrap(<CreateCourseDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('form-field-code')).toBeTruthy();
  });

  it('renders Course Name form field', () => {
    wrap(<CreateCourseDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('form-field-name')).toBeTruthy();
  });

  it('renders Program form field', () => {
    wrap(<CreateCourseDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('form-field-program_id')).toBeTruthy();
  });

  it('does not render a Department form field (dropped — not in CreateCourseDto)', () => {
    wrap(<CreateCourseDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.queryByTestId('form-field-department_id')).toBeNull();
  });

  it('renders Credits form field', () => {
    wrap(<CreateCourseDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('form-field-credits')).toBeTruthy();
  });

  it('renders Level form field (required @IsInt on CreateCourseDto)', () => {
    wrap(<CreateCourseDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('form-field-level')).toBeTruthy();
  });

  it('shows Course Code label', () => {
    wrap(<CreateCourseDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Course Code')).toBeTruthy();
  });

  it('shows Create Course submit button', () => {
    wrap(<CreateCourseDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Create Course')).toBeTruthy();
  });

  it('shows Cancel button', () => {
    wrap(<CreateCourseDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('calls onOpenChange when Cancel is clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<CreateCourseDialog open={true} onOpenChange={onOpenChange} />);
    const cancelBtn = screen.getByText('Cancel');
    fireEvent.click(cancelBtn);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('caps the Level input at max=10 to mirror the backend @Max(10) bound', () => {
    wrap(<CreateCourseDialog open={true} onOpenChange={vi.fn()} />);
    // The Level field is rendered inside form-field-level as a number input;
    // it must carry min=1 and max=10 so an out-of-range level surfaces inline
    // instead of an opaque 400 from the global ValidationPipe.
    const levelField = screen.getByTestId('form-field-level');
    const levelInput = levelField.querySelector('input');
    expect(levelInput).toBeTruthy();
    expect(levelInput?.getAttribute('min')).toBe('1');
    expect(levelInput?.getAttribute('max')).toBe('10');
  });
});
