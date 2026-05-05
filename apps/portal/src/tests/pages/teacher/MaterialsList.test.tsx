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

vi.mock('date-fns', () => ({
  format: () => 'Jan 1, 2025',
}));

import { MaterialsListCard } from '@/pages/teacher/MaterialsList';
import { formatFileSize, getFileIcon } from '@/pages/teacher/MaterialsList.helpers';

const makeMaterial = (overrides = {}) => ({
  id: 'm1',
  file_name: 'notes.pdf',
  file_type: 'application/pdf',
  file_size: 1048576,
  created_at: '2025-01-01T00:00:00Z',
  course_id: 'c1',
  title: 'Chapter 1 Notes',
  ...overrides,
});

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('formatFileSize', () => {
  it('formats bytes', () => {
    expect(formatFileSize(512)).toBe('512 B');
  });
  it('formats kilobytes', () => {
    expect(formatFileSize(2048)).toBe('2.0 KB');
  });
  it('formats megabytes', () => {
    expect(formatFileSize(1048576)).toBe('1.0 MB');
  });
});

describe('getFileIcon', () => {
  it('returns element for pdf', () => {
    const icon = getFileIcon('application/pdf');
    expect(icon).toBeTruthy();
  });
  it('returns element for image', () => {
    const icon = getFileIcon('image/png');
    expect(icon).toBeTruthy();
  });
});

describe('MaterialsListCard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <MaterialsListCard
        materials={[makeMaterial()]}
        searchQuery=""
        courseFilter="all"
        onDownload={vi.fn()}
        onDelete={vi.fn()}
        onOpenUpload={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('renders My Materials heading', () => {
    const { getByText } = wrap(
      <MaterialsListCard
        materials={[makeMaterial()]}
        searchQuery=""
        courseFilter="all"
        onDownload={vi.fn()}
        onDelete={vi.fn()}
        onOpenUpload={vi.fn()}
      />
    );
    expect(getByText('My Materials')).toBeTruthy();
  });

  it('renders material title', () => {
    const { getByText } = wrap(
      <MaterialsListCard
        materials={[makeMaterial()]}
        searchQuery=""
        courseFilter="all"
        onDownload={vi.fn()}
        onDelete={vi.fn()}
        onOpenUpload={vi.fn()}
      />
    );
    expect(getByText('Chapter 1 Notes')).toBeTruthy();
  });

  it('shows empty state when no materials', () => {
    const { getByText } = wrap(
      <MaterialsListCard
        materials={[]}
        searchQuery=""
        courseFilter="all"
        onDownload={vi.fn()}
        onDelete={vi.fn()}
        onOpenUpload={vi.fn()}
      />
    );
    expect(getByText('No materials uploaded yet')).toBeTruthy();
  });

  it('shows no match text when search active but no results', () => {
    const { getByText } = wrap(
      <MaterialsListCard
        materials={[]}
        searchQuery="xyz"
        courseFilter="all"
        onDownload={vi.fn()}
        onDelete={vi.fn()}
        onOpenUpload={vi.fn()}
      />
    );
    expect(getByText('No materials match your search')).toBeTruthy();
  });
});
