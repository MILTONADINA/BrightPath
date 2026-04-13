import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, ...props }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} type={type} {...props}>{children}</button>
  )
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, onCheckedChange, ...props }: any) => (
    <input type="checkbox" data-testid="switch" checked={checked} onChange={(e) => onCheckedChange?.(e.target.checked)} {...props} />
  )
}));

vi.mock('@/components/ui/form', () => ({
  FormControl: ({ children }: any) => <div data-testid="formcontrol">{children}</div>,
  FormField: ({ render, control, name }: any) => render({ field: { value: false, onChange: vi.fn(), name, ref: vi.fn() } }),
  FormItem: ({ children, ...props }: any) => <div data-testid="formitem" {...props}>{children}</div>,
  FormLabel: ({ children, ...props }: any) => <label data-testid="formlabel" {...props}>{children}</label>
}));

import { UploadMaterialFormActions } from '@/components/courses/UploadMaterialFormActions';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockControl = {} as any;

describe('UploadMaterialFormActions', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <UploadMaterialFormActions
        control={mockControl}
        selectedFile={null}
        onFileChange={vi.fn()}
        isPending={false}
        isChecking={false}
        onCancel={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('shows "Choose File" when no file is selected', () => {
    const { getByText } = wrap(
      <UploadMaterialFormActions
        control={mockControl}
        selectedFile={null}
        onFileChange={vi.fn()}
        isPending={false}
        isChecking={false}
        onCancel={vi.fn()}
      />
    );
    expect(getByText('Choose File')).toBeTruthy();
  });

  it('shows "Change File" when a file is selected', () => {
    const mockFile = new File(['content'], 'test.pdf', { type: 'application/pdf' });
    const { getByText } = wrap(
      <UploadMaterialFormActions
        control={mockControl}
        selectedFile={mockFile}
        onFileChange={vi.fn()}
        isPending={false}
        isChecking={false}
        onCancel={vi.fn()}
      />
    );
    expect(getByText('Change File')).toBeTruthy();
  });

  it('shows the file name when a file is selected', () => {
    const mockFile = new File(['content'], 'test-document.pdf', { type: 'application/pdf' });
    const { getByText } = wrap(
      <UploadMaterialFormActions
        control={mockControl}
        selectedFile={mockFile}
        onFileChange={vi.fn()}
        isPending={false}
        isChecking={false}
        onCancel={vi.fn()}
      />
    );
    expect(getByText('test-document.pdf')).toBeTruthy();
  });

  it('calls onCancel when Cancel button is clicked', () => {
    const onCancel = vi.fn();
    const { getAllByTestId } = wrap(
      <UploadMaterialFormActions
        control={mockControl}
        selectedFile={null}
        onFileChange={vi.fn()}
        isPending={false}
        isChecking={false}
        onCancel={onCancel}
      />
    );
    const buttons = getAllByTestId('button');
    const cancelButton = buttons.find(b => b.textContent === 'Cancel');
    expect(cancelButton).toBeTruthy();
    fireEvent.click(cancelButton!);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('shows "Checking quota..." when isChecking is true', () => {
    const { getByText } = wrap(
      <UploadMaterialFormActions
        control={mockControl}
        selectedFile={new File([''], 'f.pdf')}
        onFileChange={vi.fn()}
        isPending={false}
        isChecking={true}
        onCancel={vi.fn()}
      />
    );
    expect(getByText('Checking quota...')).toBeTruthy();
  });

  it('shows "Uploading..." when isPending is true', () => {
    const { getByText } = wrap(
      <UploadMaterialFormActions
        control={mockControl}
        selectedFile={new File([''], 'f.pdf')}
        onFileChange={vi.fn()}
        isPending={true}
        isChecking={false}
        onCancel={vi.fn()}
      />
    );
    expect(getByText('Uploading...')).toBeTruthy();
  });

  it('renders publish immediately switch', () => {
    const { getByTestId } = wrap(
      <UploadMaterialFormActions
        control={mockControl}
        selectedFile={null}
        onFileChange={vi.fn()}
        isPending={false}
        isChecking={false}
        onCancel={vi.fn()}
      />
    );
    expect(getByTestId('switch')).toBeTruthy();
  });
});
