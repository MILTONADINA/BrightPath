import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <table data-testid="table" {...props}>{children}</table>,
  TableBody: ({ children, ...props }: any) => <tbody {...props}>{children}</tbody>,
  TableCell: ({ children, ...props }: any) => <td {...props}>{children}</td>,
  TableHead: ({ children, ...props }: any) => <th {...props}>{children}</th>,
  TableHeader: ({ children, ...props }: any) => <thead {...props}>{children}</thead>,
  TableRow: ({ children, ...props }: any) => <tr {...props}>{children}</tr>,
}));

vi.mock('date-fns', () => ({
  format: () => 'Jan 1, 2025',
}));

import { MaterialsTable } from '@/pages/teacher/MaterialsTable';
import type { CourseMaterialWithDetails } from '@/lib/api/lms';

const makeMaterial = (
  overrides: Partial<CourseMaterialWithDetails> = {},
): CourseMaterialWithDetails => ({
  id: 'm1',
  tenant_id: 'tenant-1',
  organization_id: 'organization-1',
  title: 'Chapter Notes',
  description: 'First chapter',
  category: 'document',
  material_type: 'document',
  file_url: 'https://example.com/file.pdf',
  file_size_bytes: 102400,
  visibility: 'public',
  uploaded_by: 'teacher-1',
  created_at: '2025-01-01T00:00:00Z',
  updated_at: '2025-01-01T00:00:00Z',
  ...overrides,
});

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('MaterialsTable', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <MaterialsTable
        materials={[makeMaterial()]}
        onPublish={vi.fn()}
        onDownload={vi.fn()}
        onDelete={vi.fn()}
        onUploadClick={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('renders All Materials heading', () => {
    const { getByText } = wrap(
      <MaterialsTable
        materials={[makeMaterial()]}
        onPublish={vi.fn()}
        onDownload={vi.fn()}
        onDelete={vi.fn()}
        onUploadClick={vi.fn()}
      />
    );
    expect(getByText('All Materials')).toBeTruthy();
  });

  it('renders material title in table', () => {
    const { getByText } = wrap(
      <MaterialsTable
        materials={[makeMaterial()]}
        onPublish={vi.fn()}
        onDownload={vi.fn()}
        onDelete={vi.fn()}
        onUploadClick={vi.fn()}
      />
    );
    expect(getByText('Chapter Notes')).toBeTruthy();
  });

  it('shows Published badge for public materials', () => {
    const { getByText } = wrap(
      <MaterialsTable
        materials={[makeMaterial({ visibility: 'public' })]}
        onPublish={vi.fn()}
        onDownload={vi.fn()}
        onDelete={vi.fn()}
        onUploadClick={vi.fn()}
      />
    );
    expect(getByText('Published')).toBeTruthy();
  });

  it('shows Draft badge for non-public materials', () => {
    const { getByText } = wrap(
      <MaterialsTable
        materials={[makeMaterial({ visibility: 'draft' })]}
        onPublish={vi.fn()}
        onDownload={vi.fn()}
        onDelete={vi.fn()}
        onUploadClick={vi.fn()}
      />
    );
    expect(getByText('Draft')).toBeTruthy();
  });

  it('shows empty state when no materials', () => {
    const { getByText } = wrap(
      <MaterialsTable
        materials={[]}
        onPublish={vi.fn()}
        onDownload={vi.fn()}
        onDelete={vi.fn()}
        onUploadClick={vi.fn()}
      />
    );
    expect(getByText('No course materials yet')).toBeTruthy();
  });

  it('shows empty state when materials is undefined', () => {
    const { getByText } = wrap(
      <MaterialsTable
        materials={undefined}
        onPublish={vi.fn()}
        onDownload={vi.fn()}
        onDelete={vi.fn()}
        onUploadClick={vi.fn()}
      />
    );
    expect(getByText('No course materials yet')).toBeTruthy();
  });
});
