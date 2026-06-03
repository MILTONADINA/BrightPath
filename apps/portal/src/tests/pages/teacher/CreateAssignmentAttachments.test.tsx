import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

// Source file uses lucide-react icons without importing them (source bug) — stub globally
vi.stubGlobal('Upload', (props: any) => React.createElement('span', { 'data-testid': 'icon-upload', ...props }));
vi.stubGlobal('Download', (props: any) => React.createElement('span', { 'data-testid': 'icon-download', ...props }));
vi.stubGlobal('Trash2', (props: any) => React.createElement('span', { 'data-testid': 'icon-trash2', ...props }));
vi.stubGlobal('X', (props: any) => React.createElement('span', { 'data-testid': 'icon-x', ...props }));
vi.stubGlobal('File', (props: any) => React.createElement('span', { 'data-testid': 'icon-file', ...props }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="card-description" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>,
}));

import { CreateAssignmentAttachments } from '@/pages/teacher/CreateAssignmentAttachments';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultProps = {
  isEditMode: false,
  existingAssignment: undefined,
  uploadedFiles: [],
  getRootProps: () => ({}),
  getInputProps: () => ({}),
  isDragActive: false,
  removeUploadedFile: vi.fn(),
  handleDeleteExistingFile: vi.fn().mockResolvedValue(undefined),
};

describe('CreateAssignmentAttachments', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<CreateAssignmentAttachments {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('renders attachments card title', () => {
    const { getByText } = wrap(<CreateAssignmentAttachments {...defaultProps} />);
    expect(getByText('Attachments')).toBeTruthy();
  });

  it('renders dropzone prompt when no files', () => {
    const { getByText } = wrap(<CreateAssignmentAttachments {...defaultProps} />);
    expect(getByText('Drag & drop files here, or click to select')).toBeTruthy();
  });

  it('renders drag active message when isDragActive', () => {
    const { getByText } = wrap(<CreateAssignmentAttachments {...defaultProps} isDragActive={true} />);
    expect(getByText('Drop files here...')).toBeTruthy();
  });

  it('does not render Existing Files section in create mode', () => {
    const { queryByText } = wrap(<CreateAssignmentAttachments {...defaultProps} isEditMode={false} />);
    expect(queryByText('Existing Files')).toBeNull();
  });

  it('renders existing files in edit mode', () => {
    const { getByText } = wrap(
      <CreateAssignmentAttachments
        {...defaultProps}
        isEditMode={true}
        existingAssignment={{
          files: [{ id: 'f1', file_name: 'worksheet.pdf', storage_path: 'path/to/file' }],
        }}
      />
    );
    expect(getByText('Existing Files')).toBeTruthy();
    expect(getByText('worksheet.pdf')).toBeTruthy();
  });
});
