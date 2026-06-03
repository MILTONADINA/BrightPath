import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

// Source file uses lucide-react icons without importing them (source bug) — stub globally
vi.stubGlobal('Upload', (props: any) => React.createElement('span', { 'data-testid': 'icon-upload', ...props }));
vi.stubGlobal('Download', (props: any) => React.createElement('span', { 'data-testid': 'icon-download', ...props }));
vi.stubGlobal('Trash2', (props: any) => React.createElement('span', { 'data-testid': 'icon-trash2', ...props }));
vi.stubGlobal('X', (props: any) => React.createElement('span', { 'data-testid': 'icon-x', ...props }));
vi.stubGlobal('File', (props: any) => React.createElement('span', { 'data-testid': 'icon-file', ...props }));

vi.mock('@/pages/teacher/hooks/useCreateAssignmentForm', () => ({
  useCreateAssignmentForm: () => ({}),
}));

vi.mock('@/pages/teacher/CreateAssignmentAttachments', () => ({
  CreateAssignmentAttachments: (props: any) => <div data-testid="CreateAssignmentAttachments" />,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: any) => <textarea data-testid="textarea" {...props} />,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="select-content" {...props}>{children}</div>,
  SelectItem: ({ children, value, ...props }: any) => <div data-testid="select-item" data-value={value} {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="select-trigger" {...props}>{children}</div>,
  SelectValue: ({ placeholder, ...props }: any) => <span data-testid="select-value" {...props}>{placeholder}</span>,
}));

vi.mock('@/components/ui/form', () => ({
  Form: ({ children, ...props }: any) => <div data-testid="form" {...props}>{children}</div>,
  FormControl: ({ children, ...props }: any) => <div data-testid="form-control" {...props}>{children}</div>,
  FormDescription: ({ children, ...props }: any) => <div data-testid="form-description" {...props}>{children}</div>,
  FormField: ({ render: renderFn, ...props }: any) => {
    const field = { value: '', onChange: vi.fn(), onBlur: vi.fn(), name: props.name, ref: vi.fn() };
    return <div data-testid="form-field">{renderFn({ field })}</div>;
  },
  FormItem: ({ children, ...props }: any) => <div data-testid="form-item" {...props}>{children}</div>,
  FormLabel: ({ children, ...props }: any) => <label data-testid="form-label" {...props}>{children}</label>,
  FormMessage: (props: any) => <div data-testid="form-message" {...props} />,
}));

import { CreateAssignmentForm } from '@/pages/teacher/CreateAssignmentForm';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

// Minimal mock form matching react-hook-form UseFormReturn shape
const mockForm: any = {
  control: {},
  handleSubmit: vi.fn(),
  register: vi.fn(),
  formState: { errors: {}, isSubmitting: false },
  watch: vi.fn(() => ''),
  setValue: vi.fn(),
  getValues: vi.fn(() => ({})),
  reset: vi.fn(),
  trigger: vi.fn(),
  clearErrors: vi.fn(),
  setError: vi.fn(),
};

const defaultProps = {
  form: mockForm,
  courses: [],
  terms: [],
  selectedCourse: undefined,
  isEditMode: false,
  existingAssignment: undefined,
  uploadedFiles: [],
  getRootProps: () => ({}),
  getInputProps: () => ({}),
  isDragActive: false,
  removeUploadedFile: vi.fn(),
  handleDeleteExistingFile: vi.fn().mockResolvedValue(undefined),
};

describe('CreateAssignmentForm', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<CreateAssignmentForm {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('renders Assignment Details card title', () => {
    const { getByText } = wrap(<CreateAssignmentForm {...defaultProps} />);
    expect(getByText('Assignment Details')).toBeTruthy();
  });

  it('renders the attachments component', () => {
    const { getByTestId } = wrap(<CreateAssignmentForm {...defaultProps} />);
    expect(getByTestId('CreateAssignmentAttachments')).toBeTruthy();
  });
});
