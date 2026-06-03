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
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    isLoading: false,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, size, asChild }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ id, type, accept, onChange, ...props }: any) => (
    <input id={id} type={type} accept={accept} onChange={onChange} data-testid={id || 'input'} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children }: any) => <label>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div>
      <select value={value} onChange={(e) => onValueChange && onValueChange(e.target.value)}>
        {children}
      </select>
    </div>
  ),
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: () => <span />,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
}));

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);

const DEFAULT_PROPS = {
  entityType: 'students' as const,
  onEntityTypeChange: vi.fn(),
  onFileUpload: vi.fn(),
  onDownloadTemplate: vi.fn(),
  isProcessing: false,
};

describe('FileUploadStep (bulk-import)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders Entity Type label', async () => {
    const { FileUploadStep } = await import('@/components/import/bulk-import/FileUploadStep');
    render(
      <Wrapper>
        <FileUploadStep {...DEFAULT_PROPS} />
      </Wrapper>
    );
    expect(screen.getByText('Entity Type')).toBeDefined();
  });

  it('renders Students and Staff options', async () => {
    const { FileUploadStep } = await import('@/components/import/bulk-import/FileUploadStep');
    render(
      <Wrapper>
        <FileUploadStep {...DEFAULT_PROPS} />
      </Wrapper>
    );
    expect(screen.getByText('Students')).toBeDefined();
    expect(screen.getByText('Staff')).toBeDefined();
  });

  it('renders upload drop zone', async () => {
    const { FileUploadStep } = await import('@/components/import/bulk-import/FileUploadStep');
    render(
      <Wrapper>
        <FileUploadStep {...DEFAULT_PROPS} />
      </Wrapper>
    );
    expect(screen.getByText(/upload CSV or Excel file/i)).toBeDefined();
  });

  it('renders Choose file button', async () => {
    const { FileUploadStep } = await import('@/components/import/bulk-import/FileUploadStep');
    render(
      <Wrapper>
        <FileUploadStep {...DEFAULT_PROPS} />
      </Wrapper>
    );
    expect(screen.getByText('Choose file')).toBeDefined();
  });

  it('renders Download Template button', async () => {
    const { FileUploadStep } = await import('@/components/import/bulk-import/FileUploadStep');
    render(
      <Wrapper>
        <FileUploadStep {...DEFAULT_PROPS} />
      </Wrapper>
    );
    expect(screen.getByText('Download Template')).toBeDefined();
  });

  it('calls onDownloadTemplate when Download Template clicked', async () => {
    const { FileUploadStep } = await import('@/components/import/bulk-import/FileUploadStep');
    const onDownloadTemplate = vi.fn();
    render(
      <Wrapper>
        <FileUploadStep {...DEFAULT_PROPS} onDownloadTemplate={onDownloadTemplate} />
      </Wrapper>
    );
    fireEvent.click(screen.getByText('Download Template'));
    expect(onDownloadTemplate).toHaveBeenCalled();
  });

  it('Choose file button is disabled when isProcessing', async () => {
    const { FileUploadStep } = await import('@/components/import/bulk-import/FileUploadStep');
    render(
      <Wrapper>
        <FileUploadStep {...DEFAULT_PROPS} isProcessing={true} />
      </Wrapper>
    );
    // The Button asChild wraps a span — find the nearest button ancestor
    const span = screen.getByText('Choose file');
    const btn = span.closest('button') || span;
    expect((btn as HTMLButtonElement).disabled).toBe(true);
  });

  it('calls onEntityTypeChange when entity type select changes', async () => {
    const { FileUploadStep } = await import('@/components/import/bulk-import/FileUploadStep');
    const onEntityTypeChange = vi.fn();
    render(
      <Wrapper>
        <FileUploadStep {...DEFAULT_PROPS} onEntityTypeChange={onEntityTypeChange} />
      </Wrapper>
    );
    const select = screen.getByRole('combobox');
    // Use Object.defineProperty to set value before firing change event
    Object.defineProperty(select, 'value', { configurable: true, value: 'staff' });
    fireEvent.change(select);
    expect(onEntityTypeChange).toHaveBeenCalled();
  });

  it('file input accepts csv and xlsx', async () => {
    const { FileUploadStep } = await import('@/components/import/bulk-import/FileUploadStep');
    render(
      <Wrapper>
        <FileUploadStep {...DEFAULT_PROPS} />
      </Wrapper>
    );
    const fileInput = document.querySelector('#file-upload') as HTMLInputElement;
    expect(fileInput).not.toBeNull();
    expect(fileInput.accept).toContain('.csv');
    expect(fileInput.accept).toContain('.xlsx');
  });
});
