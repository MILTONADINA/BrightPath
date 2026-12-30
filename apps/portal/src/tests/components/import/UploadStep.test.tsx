import { buildCsv, parseCsvRows } from '@/lib/csv/serializeCsv';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }),
  };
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
  Button: ({ children, onClick, disabled, variant, size }: any) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant} data-size={size}>{children}</button>
  ),
}));

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{children}</MemoryRouter>
  </QueryClientProvider>
);

describe('UploadStep', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders drag-and-drop area', async () => {
    const { UploadStep } = await import('@/components/import/UploadStep');
    render(
      <Wrapper>
        <UploadStep onFileUpload={vi.fn()} onDownloadTemplate={vi.fn()} />
      </Wrapper>
    );
    expect(screen.getByText(/drag and drop your file here/i)).toBeDefined();
  });

  it('renders Choose file button', async () => {
    const { UploadStep } = await import('@/components/import/UploadStep');
    render(
      <Wrapper>
        <UploadStep onFileUpload={vi.fn()} onDownloadTemplate={vi.fn()} />
      </Wrapper>
    );
    expect(screen.getByText('Choose file')).toBeDefined();
  });

  it('renders supported formats text', async () => {
    const { UploadStep } = await import('@/components/import/UploadStep');
    render(
      <Wrapper>
        <UploadStep onFileUpload={vi.fn()} onDownloadTemplate={vi.fn()} />
      </Wrapper>
    );
    expect(screen.getByText(/supported formats.*CSV.*TSV.*Excel/i)).toBeDefined();
  });

  it('renders template download section', async () => {
    const { UploadStep } = await import('@/components/import/UploadStep');
    render(
      <Wrapper>
        <UploadStep onFileUpload={vi.fn()} onDownloadTemplate={vi.fn()} />
      </Wrapper>
    );
    expect(screen.getByText('Need a template?')).toBeDefined();
    expect(screen.getByText('Download Template')).toBeDefined();
  });

  it('calls onDownloadTemplate when Download Template clicked', async () => {
    const { UploadStep } = await import('@/components/import/UploadStep');
    const onDownloadTemplate = vi.fn();
    render(
      <Wrapper>
        <UploadStep onFileUpload={vi.fn()} onDownloadTemplate={onDownloadTemplate} />
      </Wrapper>
    );
    fireEvent.click(screen.getByText('Download Template'));
    expect(onDownloadTemplate).toHaveBeenCalled();
  });

  it('calls onFileUpload when file is dropped', async () => {
    const { UploadStep } = await import('@/components/import/UploadStep');
    const onFileUpload = vi.fn();
    render(
      <Wrapper>
        <UploadStep onFileUpload={onFileUpload} onDownloadTemplate={vi.fn()} />
      </Wrapper>
    );
    const dropZone = screen.getByText(/drag and drop/i).closest('div') || document.body;
    const file = new File(
      [buildCsv(parseCsvRows('name,id\nAlice,1'), { lineEnding: '\n' })],
      'test.csv',
      { type: 'text/csv' }
    );
    const dropEvent = new Event('drop', { bubbles: true }) as any;
    dropEvent.dataTransfer = { files: [file] };
    dropEvent.preventDefault = vi.fn();
    dropEvent.stopPropagation = vi.fn();
    fireEvent(dropZone, dropEvent);
    expect(onFileUpload).toHaveBeenCalledWith(file);
  });

  it('renders file input with correct accept attribute', async () => {
    const { UploadStep } = await import('@/components/import/UploadStep');
    render(
      <Wrapper>
        <UploadStep onFileUpload={vi.fn()} onDownloadTemplate={vi.fn()} />
      </Wrapper>
    );
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput).not.toBeNull();
    expect(fileInput.accept).toContain('.csv');
  });

  it('renders template description text', async () => {
    const { UploadStep } = await import('@/components/import/UploadStep');
    render(
      <Wrapper>
        <UploadStep onFileUpload={vi.fn()} onDownloadTemplate={vi.fn()} />
      </Wrapper>
    );
    expect(screen.getByText(/download our excel template/i)).toBeDefined();
  });
});
