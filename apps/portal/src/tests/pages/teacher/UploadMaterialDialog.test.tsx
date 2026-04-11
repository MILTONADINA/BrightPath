import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: any) => <textarea data-testid="textarea" {...props} />
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ open, children }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialogcontent">{children}</div>,
  DialogDescription: ({ children }: any) => <div data-testid="dialogdescription">{children}</div>,
  DialogFooter: ({ children }: any) => <div data-testid="dialogfooter">{children}</div>,
  DialogHeader: ({ children }: any) => <div data-testid="dialogheader">{children}</div>,
  DialogTitle: ({ children }: any) => <div data-testid="dialogtitle">{children}</div>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div data-testid="select">{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div data-testid="select-trigger">{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder || ''}</span>,
}));

import { UploadMaterialDialog } from '@/pages/teacher/UploadMaterialDialog';

const defaultFormData = {
  title: '',
  description: '',
  category: 'notes' as const,
  course_id: null,
  class_id: null,
  term_id: null,
  is_published: false,
};

const defaultProps = {
  open: true,
  onOpenChange: vi.fn(),
  formData: defaultFormData,
  onFormDataChange: vi.fn(),
  onFileChange: vi.fn(),
  onUpload: vi.fn(),
  isUploading: false,
};

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('UploadMaterialDialog', () => {
  it('renders without crashing when open', () => {
    const { container } = wrap(<UploadMaterialDialog {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('does not render when closed', () => {
    const { queryByTestId } = wrap(<UploadMaterialDialog {...defaultProps} open={false} />);
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog title', () => {
    const { getByText } = wrap(<UploadMaterialDialog {...defaultProps} />);
    expect(getByText('Upload Course Material')).toBeTruthy();
  });

  it('renders description', () => {
    const { getByText } = wrap(<UploadMaterialDialog {...defaultProps} />);
    expect(getByText('Add a new learning resource for your students')).toBeTruthy();
  });

  it('renders File label', () => {
    const { getByText } = wrap(<UploadMaterialDialog {...defaultProps} />);
    expect(getByText('File *')).toBeTruthy();
  });

  it('renders Title label', () => {
    const { getByText } = wrap(<UploadMaterialDialog {...defaultProps} />);
    expect(getByText('Title *')).toBeTruthy();
  });

  it('renders Category label', () => {
    const { getByText } = wrap(<UploadMaterialDialog {...defaultProps} />);
    expect(getByText('Category')).toBeTruthy();
  });

  it('shows Uploading text when isUploading is true', () => {
    const { getByText } = wrap(<UploadMaterialDialog {...defaultProps} isUploading={true} />);
    expect(getByText('Uploading...')).toBeTruthy();
  });

  it('shows Upload text when not uploading', () => {
    const { getByText } = wrap(<UploadMaterialDialog {...defaultProps} isUploading={false} />);
    expect(getByText('Upload')).toBeTruthy();
  });

  it('renders Cancel button', () => {
    const { getByText } = wrap(<UploadMaterialDialog {...defaultProps} />);
    expect(getByText('Cancel')).toBeTruthy();
  });
});
