import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, isLoading: false, user: { id: 'u1' } }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useCourseMaterials', () => ({
  useUploadCourseMaterial: () => ({
    mutateAsync: vi.fn().mockResolvedValue({}),
    isPending: false,
  }),
}));

const academicReads = vi.hoisted(() => ({
  classes: { data: [] as any[], isLoading: false, error: null as Error | null, refetch: vi.fn() },
  courses: { data: [] as any[], isLoading: false, error: null as Error | null, refetch: vi.fn() },
}));

vi.mock('@/hooks/useAcademicData', () => ({
  useClassSections: () => academicReads.classes,
  useCourses: () => academicReads.courses,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <div>{title}<button onClick={retry}>Retry</button></div>,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div data-testid="dialog-footer">{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, variant, ...props }: any) => (
    <button onClick={onClick} disabled={disabled} type={type || 'button'} data-variant={variant} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, id, type, required, accept, ...props }: any) => (
    <input
      data-testid={`input-${id}`}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      id={id}
      type={type || 'text'}
      accept={accept}
      required={required}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, placeholder, id, rows, ...props }: any) => (
    <textarea data-testid={`textarea-${id}`} value={value} onChange={onChange} placeholder={placeholder} id={id} rows={rows} {...props} />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <select data-testid="select-control" value={value} onChange={(e) => onValueChange(e.target.value)}>{children}</select>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="select-trigger" {...props}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ checked, onCheckedChange, id, ...props }: any) => (
    <input
      type="checkbox"
      data-testid="publish-checkbox"
      id={id}
      checked={checked}
      onChange={(e) => onCheckedChange?.(e.target.checked)}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label htmlFor={htmlFor} {...props}>{children}</label>,
}));

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={makeQC()}><MemoryRouter>{children}</MemoryRouter></QueryClientProvider>
);

describe('UploadMaterialDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    academicReads.classes = {
      data: [{ id: 'cls1', name: 'Form 1A' }, { id: 'cls2', name: 'Form 2B' }],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    };
    academicReads.courses = {
      data: [{ id: 'crs1', name: 'Mathematics' }, { id: 'crs2', name: 'Biology' }],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    };
  });

  it('renders nothing when open=false', async () => {
    const { UploadMaterialDialog } = await import('@/components/library/UploadMaterialDialog');
    const { container } = render(<Wrapper><UploadMaterialDialog open={false} onOpenChange={vi.fn()} /></Wrapper>);
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open=true', async () => {
    const { UploadMaterialDialog } = await import('@/components/library/UploadMaterialDialog');
    render(<Wrapper><UploadMaterialDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByTestId('dialog')).toBeDefined();
  });

  it('renders Upload Course Material title', async () => {
    const { UploadMaterialDialog } = await import('@/components/library/UploadMaterialDialog');
    render(<Wrapper><UploadMaterialDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText('Upload Course Material')).toBeDefined();
  });

  it('renders dialog description', async () => {
    const { UploadMaterialDialog } = await import('@/components/library/UploadMaterialDialog');
    render(<Wrapper><UploadMaterialDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText(/Upload documents, media, or other learning materials/i)).toBeDefined();
  });

  it('renders file input', async () => {
    const { UploadMaterialDialog } = await import('@/components/library/UploadMaterialDialog');
    render(<Wrapper><UploadMaterialDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByTestId('input-file')).toBeDefined();
  });

  it('renders title input', async () => {
    const { UploadMaterialDialog } = await import('@/components/library/UploadMaterialDialog');
    render(<Wrapper><UploadMaterialDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByTestId('input-title')).toBeDefined();
  });

  it('renders description textarea', async () => {
    const { UploadMaterialDialog } = await import('@/components/library/UploadMaterialDialog');
    render(<Wrapper><UploadMaterialDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByTestId('textarea-description')).toBeDefined();
  });

  it('renders Publish immediately checkbox', async () => {
    const { UploadMaterialDialog } = await import('@/components/library/UploadMaterialDialog');
    render(<Wrapper><UploadMaterialDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByTestId('publish-checkbox')).toBeDefined();
  });

  it('renders Cancel button', async () => {
    const { UploadMaterialDialog } = await import('@/components/library/UploadMaterialDialog');
    render(<Wrapper><UploadMaterialDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText('Cancel')).toBeDefined();
  });

  it('calls onOpenChange(false) when Cancel clicked', async () => {
    const { UploadMaterialDialog } = await import('@/components/library/UploadMaterialDialog');
    const onOpenChange = vi.fn();
    render(<Wrapper><UploadMaterialDialog open={true} onOpenChange={onOpenChange} /></Wrapper>);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders Upload button', async () => {
    const { UploadMaterialDialog } = await import('@/components/library/UploadMaterialDialog');
    render(<Wrapper><UploadMaterialDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText('Upload')).toBeDefined();
  });

  it('renders max file size hint', async () => {
    const { UploadMaterialDialog } = await import('@/components/library/UploadMaterialDialog');
    render(<Wrapper><UploadMaterialDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText(/Max 20MB/i)).toBeDefined();
  });

  it('renders Publish immediately label', async () => {
    const { UploadMaterialDialog } = await import('@/components/library/UploadMaterialDialog');
    render(<Wrapper><UploadMaterialDialog open={true} onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText(/Publish immediately/i)).toBeDefined();
  });

  it('offers only the canonical server material categories', async () => {
    const { UploadMaterialDialog } = await import('@/components/library/UploadMaterialDialog');
    render(<Wrapper><UploadMaterialDialog open onOpenChange={vi.fn()} /></Wrapper>);
    const labels = screen.getAllByRole('option').map((option) => option.textContent);
    expect(labels).toEqual(expect.arrayContaining(['Document', 'Video', 'Audio', 'Link', 'Image', 'Other']));
    expect(labels).not.toEqual(expect.arrayContaining(['Notes', 'Assignment', 'Resource', 'Syllabus']));
  });

  it('does not expose a discarded term control and explains the contract', async () => {
    const { UploadMaterialDialog } = await import('@/components/library/UploadMaterialDialog');
    render(<Wrapper><UploadMaterialDialog open onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.queryByText(/^Term/)).toBeNull();
    expect(screen.getByText(/term assignment is not supported/i)).toBeInTheDocument();
  });

  it('blocks upload and retries when prerequisite lookups fail', async () => {
    academicReads.classes.error = new Error('classes unavailable');
    const { UploadMaterialDialog } = await import('@/components/library/UploadMaterialDialog');
    render(<Wrapper><UploadMaterialDialog open onOpenChange={vi.fn()} /></Wrapper>);
    expect(screen.getByText('Classes and subjects unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No classes configured')).toBeNull();
    expect(screen.getByRole('button', { name: 'Upload' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(academicReads.classes.refetch).toHaveBeenCalledTimes(1);
    expect(academicReads.courses.refetch).toHaveBeenCalledTimes(1);
  });
});
