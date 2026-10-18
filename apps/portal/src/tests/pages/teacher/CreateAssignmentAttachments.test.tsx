import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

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

  // INV-STORAGE-006: GET /assignments/:id returns {id, fileId, name, url,
  // type, size, ingestState} views — never file_name/file_url/storage_path.
  const usable = {
    id: 'attachment-1',
    fileId: 'file-1',
    name: 'worksheet.pdf',
    url: 'https://signed.example/worksheet?token=t',
    type: 'application/pdf',
    size: 2048,
    ingestState: 'usable',
  };
  const pending = {
    id: 'attachment-2',
    fileId: 'file-2',
    name: 'answers (draft).pdf',
    url: null,
    type: 'application/pdf',
    size: 1024,
    ingestState: 'scan_pending',
  };

  it('renders the backend attachment views by name in edit mode', () => {
    const { getByText } = wrap(
      <CreateAssignmentAttachments
        {...defaultProps}
        isEditMode={true}
        existingAssignment={{ files: [usable, pending] }}
      />
    );
    expect(getByText('Existing Files')).toBeTruthy();
    expect(getByText('worksheet.pdf')).toBeTruthy();
    expect(getByText('answers (draft).pdf')).toBeTruthy();
  });

  it('opens the minted capability, and only that, for a servable attachment', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    try {
      const { getByLabelText } = wrap(
        <CreateAssignmentAttachments
          {...defaultProps}
          isEditMode={true}
          existingAssignment={{ files: [usable] }}
        />
      );
      const download = getByLabelText('Download worksheet.pdf') as HTMLButtonElement;
      expect(download.disabled).toBe(false);
      fireEvent.click(download);
      expect(open).toHaveBeenCalledWith(usable.url, '_blank', 'noopener,noreferrer');
    } finally {
      open.mockRestore();
    }
  });

  it('disables Download when the file may not be served yet (url null)', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    try {
      const { getByLabelText } = wrap(
        <CreateAssignmentAttachments
          {...defaultProps}
          isEditMode={true}
          existingAssignment={{ files: [pending] }}
        />
      );
      const download = getByLabelText('Download answers (draft).pdf') as HTMLButtonElement;
      expect(download.disabled).toBe(true);
      fireEvent.click(download);
      expect(open).not.toHaveBeenCalled();
    } finally {
      open.mockRestore();
    }
  });

  it('deletes an attachment by its row id alone', () => {
    const handleDeleteExistingFile = vi.fn().mockResolvedValue(undefined);
    const { getByLabelText } = wrap(
      <CreateAssignmentAttachments
        {...defaultProps}
        isEditMode={true}
        existingAssignment={{ files: [pending] }}
        handleDeleteExistingFile={handleDeleteExistingFile}
      />
    );
    fireEvent.click(getByLabelText('Delete answers (draft).pdf'));
    expect(handleDeleteExistingFile).toHaveBeenCalledWith('attachment-2');
  });
});
