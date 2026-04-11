import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: any) => <textarea data-testid="textarea" {...props} />
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div data-testid="select">{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div data-testid="select-trigger">{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ open, children }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialogcontent">{children}</div>,
  DialogDescription: ({ children }: any) => <div data-testid="dialogdescription">{children}</div>,
  DialogFooter: ({ children }: any) => <div data-testid="dialogfooter">{children}</div>,
  DialogHeader: ({ children }: any) => <div data-testid="dialogheader">{children}</div>,
  DialogTitle: ({ children }: any) => <div data-testid="dialogtitle">{children}</div>,
}));

// MaterialUploadDialog imports formatFileSize from MaterialsList
vi.mock('@/pages/teacher/MaterialsList', () => ({
  formatFileSize: (bytes: number) => `${bytes} B`,
  getFileIcon: () => null,
  MaterialsListCard: (props: any) => <div data-testid="MaterialsListCard" />,
}));

import { MaterialUploadDialog } from '@/pages/teacher/MaterialUploadDialog';

const courses = [
  { id: 'c1', name: 'Math 101', code: 'MTH101' },
  { id: 'c2', name: 'Physics', code: 'PHY101' },
];

const defaultProps = {
  open: true,
  onOpenChange: vi.fn(),
  courses,
  selectedCourse: '',
  setSelectedCourse: vi.fn(),
  fileDescription: '',
  setFileDescription: vi.fn(),
  uploadedFile: null,
  getRootProps: () => ({}),
  getInputProps: () => ({}),
  isDragActive: false,
  onUpload: vi.fn(),
  isPending: false,
};

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MaterialUploadDialog', () => {
  it('renders without crashing when open', () => {
    const { container } = wrap(<MaterialUploadDialog {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('does not render when closed', () => {
    const { queryByTestId } = wrap(<MaterialUploadDialog {...defaultProps} open={false} />);
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog title', () => {
    const { getByText } = wrap(<MaterialUploadDialog {...defaultProps} />);
    expect(getByText('Upload Course Material')).toBeTruthy();
  });

  it('renders description text', () => {
    const { getByText } = wrap(<MaterialUploadDialog {...defaultProps} />);
    expect(getByText('Share resources with your students')).toBeTruthy();
  });

  it('shows drag and drop prompt when no file is selected', () => {
    const { getByText } = wrap(<MaterialUploadDialog {...defaultProps} />);
    expect(getByText(/Drag & drop a file/)).toBeTruthy();
  });

  it('shows uploaded file name when file is selected', () => {
    const file = new File(['content'], 'notes.pdf', { type: 'application/pdf' });
    const { getByText } = wrap(<MaterialUploadDialog {...defaultProps} uploadedFile={file} />);
    expect(getByText('notes.pdf')).toBeTruthy();
  });

  it('shows Uploading text when isPending is true', () => {
    const { getByText } = wrap(<MaterialUploadDialog {...defaultProps} isPending={true} />);
    expect(getByText('Uploading...')).toBeTruthy();
  });

  it('shows drag active text when isDragActive', () => {
    const { getByText } = wrap(<MaterialUploadDialog {...defaultProps} isDragActive={true} />);
    expect(getByText('Drop file here...')).toBeTruthy();
  });
});
