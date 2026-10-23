import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@mui/icons-material/Close', () => ({ default: () => <span>X</span> }));
vi.mock('@mui/icons-material/Delete', () => ({ default: () => <span>Del</span> }));
vi.mock('@mui/icons-material/Download', () => ({ default: () => <span>DL</span> }));
vi.mock('@mui/icons-material/Upload', () => ({ default: () => <span>UP</span> }));
vi.mock('@mui/icons-material/InsertDriveFile', () => ({ default: () => <span>File</span> }));

vi.mock('@/components/ui/form', () => ({
  FormField: ({ render: renderFn, name }: any) =>
    renderFn({ field: { value: '', onChange: vi.fn(), onBlur: vi.fn(), ref: vi.fn(), name } }),
  FormItem: ({ children }: any) => <div>{children}</div>,
  FormLabel: ({ children }: any) => <label>{children}</label>,
  FormControl: ({ children }: any) => <div>{children}</div>,
  FormMessage: () => null,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: any) => <textarea {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children }: any) => <label>{children}</label>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <h3>{children}</h3>,
  CardDescription: ({ children }: any) => <p>{children}</p>,
}));

vi.mock('react-dropzone', () => ({
  useDropzone: () => ({
    getRootProps: () => ({}),
    getInputProps: () => ({}),
    isDragActive: false,
  }),
}));

import { AssignmentInstructions } from '@/components/teacher/assignments/AssignmentInstructions';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

function makeDropzone(): any {
  return {
    getRootProps: () => ({ role: 'button', 'aria-label': 'dropzone' }),
    getInputProps: () => ({ type: 'file' }),
    isDragActive: false,
  };
}

const baseProps = {
  form: { control: {}, watch: vi.fn() } as any,
  isEditMode: false,
  existingFiles: [],
  uploadedFiles: [],
  removeUploadedFile: vi.fn(),
  handleDeleteExistingFile: vi.fn(),
  dropzoneProps: makeDropzone(),
};

describe('AssignmentInstructions', () => {
  it('renders without crashing', () => {
    wrap(<AssignmentInstructions {...baseProps} />);
    expect(screen.getAllByTestId('card').length).toBeGreaterThan(0);
  });

  it('shows Instructions label', () => {
    wrap(<AssignmentInstructions {...baseProps} />);
    expect(screen.getByText('Instructions')).toBeTruthy();
  });

  it('shows Attachments title', () => {
    wrap(<AssignmentInstructions {...baseProps} />);
    expect(screen.getByText('Attachments')).toBeTruthy();
  });

  it('shows drag and drop prompt', () => {
    wrap(<AssignmentInstructions {...baseProps} />);
    expect(screen.getByText(/Drag & drop/i)).toBeTruthy();
  });

  it('shows existing files in edit mode', () => {
    const existingFiles = [{ id: 'f1', name: 'notes.pdf', url: 'https://cdn.example/notes.pdf' }];
    wrap(<AssignmentInstructions {...baseProps} isEditMode existingFiles={existingFiles} />);
    expect(screen.getByText('notes.pdf')).toBeTruthy();
  });

  it('shows uploaded files', () => {
    const f = new File(['content'], 'report.docx', { type: 'application/vnd.openxmlformats' });
    wrap(<AssignmentInstructions {...baseProps} uploadedFiles={[f]} />);
    expect(screen.getByText('report.docx')).toBeTruthy();
  });

  it('calls removeUploadedFile when remove clicked', () => {
    const removeUploadedFile = vi.fn();
    const f = new File(['content'], 'file.pdf', { type: 'application/pdf' });
    wrap(<AssignmentInstructions {...baseProps} uploadedFiles={[f]} removeUploadedFile={removeUploadedFile} />);
    const btn = screen.getByLabelText(/Remove file\.pdf/i);
    fireEvent.click(btn);
    expect(removeUploadedFile).toHaveBeenCalledWith(0);
  });

  it('does not show existing files section when not in edit mode', () => {
    const existingFiles = [{ id: 'f1', name: 'notes.pdf', url: 'https://cdn.example/notes.pdf' }];
    wrap(<AssignmentInstructions {...baseProps} isEditMode={false} existingFiles={existingFiles} />);
    expect(screen.queryByText('Existing Files')).toBeNull();
  });
});
