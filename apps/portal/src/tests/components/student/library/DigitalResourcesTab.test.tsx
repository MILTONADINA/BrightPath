import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="card-description" {...props}>{children}</div>,
}));

vi.mock('@mui/icons-material', () => ({
  Description: (props: any) => <svg data-testid="icon-description" {...props} />,
  Search: (props: any) => <svg data-testid="icon-search" {...props} />,
  Videocam: (props: any) => <svg data-testid="icon-videocam" {...props} />,
  InsertDriveFile: (props: any) => <svg data-testid="icon-insert-drive-file" {...props} />,
  OpenInNew: (props: any) => <svg data-testid="icon-open-in-new" {...props} />,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ placeholder, value, onChange, ...props }: any) => (
    <input data-testid="search-input" placeholder={placeholder} value={value ?? ''} onChange={onChange} {...props} />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>{children}</div>
  ),
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="select-trigger" {...props}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
  SelectContent: ({ children }: any) => <div data-testid="select-content">{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...props }: any) => (
    <span data-testid="badge" data-variant={variant} {...props}>{children}</span>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => (
    <button data-testid="button" onClick={onClick} {...props}>{children}</button>
  ),
}));

import { DigitalResourcesTab } from '@/components/student/library/DigitalResourcesTab';
import type { BookWithDetails } from '@/components/student/library/types';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockResources: BookWithDetails[] = [
  {
    id: 'res-1',
    tenant_id: 't1',
    school_id: 's1',
    title: 'Chemistry Notes',
    author: 'Dr. Otieno',
    resource_type: 'pdf',
    is_available: true,
    is_digital: true,
  },
  {
    id: 'res-2',
    tenant_id: 't1',
    school_id: 's1',
    title: 'Biology Video',
    author: 'Prof. Wanjiru',
    resource_type: 'video',
    is_available: true,
    is_digital: true,
  },
];

const defaultProps = {
  resources: mockResources,
  searchQuery: '',
  setSearchQuery: vi.fn(),
  resourceTypeFilter: 'all',
  setResourceTypeFilter: vi.fn(),
  onOpenResource: vi.fn(),
};

describe('DigitalResourcesTab', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<DigitalResourcesTab {...defaultProps} />);
    expect(container.firstChild).toBeTruthy();
  });

  it('renders search input via LibraryFilters', () => {
    wrap(<DigitalResourcesTab {...defaultProps} />);
    expect(screen.getByTestId('search-input')).toBeTruthy();
  });

  it('renders search placeholder for digital resources', () => {
    wrap(<DigitalResourcesTab {...defaultProps} />);
    expect(screen.getByPlaceholderText('Search digital resources...')).toBeTruthy();
  });

  it('renders resource titles when resources are present', () => {
    wrap(<DigitalResourcesTab {...defaultProps} />);
    expect(screen.getByText('Chemistry Notes')).toBeTruthy();
    expect(screen.getByText('Biology Video')).toBeTruthy();
  });

  it('renders resource authors', () => {
    wrap(<DigitalResourcesTab {...defaultProps} />);
    expect(screen.getByText('Dr. Otieno')).toBeTruthy();
    expect(screen.getByText('Prof. Wanjiru')).toBeTruthy();
  });

  it('renders Open buttons for each resource', () => {
    wrap(<DigitalResourcesTab {...defaultProps} />);
    const buttons = screen.getAllByTestId('button');
    expect(buttons.length).toBeGreaterThanOrEqual(2);
  });

  it('renders empty state when resources array is empty', () => {
    wrap(<DigitalResourcesTab {...defaultProps} resources={[]} />);
    expect(screen.getByText('No digital resources available')).toBeTruthy();
  });

  it('renders empty state description when no resources', () => {
    wrap(<DigitalResourcesTab {...defaultProps} resources={[]} />);
    expect(screen.getByText('Digital books, PDFs, and videos will appear here')).toBeTruthy();
  });

  it('renders description icon in empty state', () => {
    wrap(<DigitalResourcesTab {...defaultProps} resources={[]} />);
    expect(screen.getByTestId('icon-description')).toBeTruthy();
  });

  it('shows resource type filter select', () => {
    wrap(<DigitalResourcesTab {...defaultProps} />);
    expect(screen.getByTestId('select')).toBeTruthy();
  });

  it('renders PDF badge for pdf resource type', () => {
    wrap(<DigitalResourcesTab {...defaultProps} />);
    expect(screen.getByText('PDF')).toBeTruthy();
  });

  it('renders VIDEO badge for video resource type', () => {
    wrap(<DigitalResourcesTab {...defaultProps} />);
    expect(screen.getByText('VIDEO')).toBeTruthy();
  });
});
