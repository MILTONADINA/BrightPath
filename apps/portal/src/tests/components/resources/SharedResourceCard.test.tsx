import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useSharedResources', () => ({
  useSharedResources: () => ({ data: [], isLoading: false, error: null }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => <button onClick={onClick} {...props}>{children}</button>,
}));

vi.mock('lucide-react', () => ({ default: () => <svg /> }));

import { SharedResourceCard } from '@/components/resources/SharedResourceCard';

// Use `any` to avoid tight coupling to the exact interface
const mockResource: any = {
  id: 'r1',
  title: 'Biology Notes',
  description: 'Comprehensive biology notes for Form 4',
  resource_type: 'course_material',
  tags: ['biology', 'form4'],
  download_count: 42,
  rating_avg: 4.5,
  version: '1.2',
  created_at: '2025-01-01T00:00:00Z',
  updated_at: '2025-01-10T00:00:00Z',
  tenant_id: 't1',
  school_id: 's1',
  created_by: 'u1',
  file_url: 'https://example.com/file.pdf',
  is_published: true,
  published_at: null,
  file_size: null,
  mime_type: null,
};

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SharedResourceCard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<SharedResourceCard resource={mockResource} />);
    expect(container).toBeTruthy();
  });

  it('renders resource title', () => {
    wrap(<SharedResourceCard resource={mockResource} />);
    expect(screen.getByText('Biology Notes')).toBeTruthy();
  });

  it('renders resource description', () => {
    wrap(<SharedResourceCard resource={mockResource} />);
    expect(screen.getByText('Comprehensive biology notes for Form 4')).toBeTruthy();
  });

  it('renders resource type badge', () => {
    wrap(<SharedResourceCard resource={mockResource} />);
    expect(screen.getByText('Course Material')).toBeTruthy();
  });

  it('renders tags', () => {
    wrap(<SharedResourceCard resource={mockResource} />);
    expect(screen.getByText('biology')).toBeTruthy();
    expect(screen.getByText('form4')).toBeTruthy();
  });

  it('renders download count', () => {
    wrap(<SharedResourceCard resource={mockResource} />);
    expect(screen.getByText('42')).toBeTruthy();
  });

  it('renders rating average', () => {
    wrap(<SharedResourceCard resource={mockResource} />);
    expect(screen.getByText('4.5')).toBeTruthy();
  });

  it('renders version number', () => {
    wrap(<SharedResourceCard resource={mockResource} />);
    expect(screen.getByText('v1.2')).toBeTruthy();
  });

  it('renders View button when onView provided', () => {
    wrap(<SharedResourceCard resource={mockResource} onView={vi.fn()} />);
    expect(screen.getByText('View')).toBeTruthy();
  });

  it('renders Download button when onDownload provided', () => {
    wrap(<SharedResourceCard resource={mockResource} onDownload={vi.fn()} />);
    expect(screen.getByText('Download')).toBeTruthy();
  });

  it('renders Share button when onShare provided', () => {
    wrap(<SharedResourceCard resource={mockResource} onShare={vi.fn()} />);
    expect(screen.getByText('Share')).toBeTruthy();
  });

  it('calls onView with resource when View clicked', () => {
    const onView = vi.fn();
    wrap(<SharedResourceCard resource={mockResource} onView={onView} />);
    fireEvent.click(screen.getByText('View'));
    expect(onView).toHaveBeenCalledWith(mockResource);
  });

  it('calls onDownload with resource when Download clicked', () => {
    const onDownload = vi.fn();
    wrap(<SharedResourceCard resource={mockResource} onDownload={onDownload} />);
    fireEvent.click(screen.getByText('Download'));
    expect(onDownload).toHaveBeenCalledWith(mockResource);
  });

  it('calls onShare with resource when Share clicked', () => {
    const onShare = vi.fn();
    wrap(<SharedResourceCard resource={mockResource} onShare={onShare} />);
    fireEvent.click(screen.getByText('Share'));
    expect(onShare).toHaveBeenCalledWith(mockResource);
  });

  it('does not render View button when onView not provided', () => {
    wrap(<SharedResourceCard resource={mockResource} />);
    expect(screen.queryByText('View')).toBeNull();
  });

  it('renders assessment type label correctly', () => {
    const assessmentResource = { ...mockResource, resource_type: 'assessment' };
    wrap(<SharedResourceCard resource={assessmentResource} />);
    expect(screen.getByText('Assessment')).toBeTruthy();
  });
});
