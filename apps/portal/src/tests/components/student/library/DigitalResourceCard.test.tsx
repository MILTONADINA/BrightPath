import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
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
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="card-description" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...props }: any) => (
    <span data-testid="badge" data-variant={variant} {...props}>{children}</span>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, size, ...props }: any) => (
    <button data-testid="button" onClick={onClick} data-size={size} {...props}>{children}</button>
  ),
}));

vi.mock('@mui/icons-material', () => ({
  Description: (props: any) => <svg data-testid="icon-description" {...props} />,
  Videocam: (props: any) => <svg data-testid="icon-videocam" {...props} />,
  InsertDriveFile: (props: any) => <svg data-testid="icon-insert-drive-file" {...props} />,
  OpenInNew: (props: any) => <svg data-testid="icon-open-in-new" {...props} />,
}));

import { DigitalResourceCard } from '@/components/student/library/DigitalResourceCard';
import type { BookWithDetails } from '@/components/student/library/types';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const pdfResource: BookWithDetails = {
  id: 'res-1',
  tenant_id: 'tenant-1',
  school_id: 'school-1',
  title: 'Physics Study Guide',
  author: 'Prof. Osei',
  resource_type: 'pdf',
  resource_url: 'https://example.com/guide.pdf',
  is_available: true,
  is_digital: true,
};

describe('DigitalResourceCard', () => {
  it('renders the card', () => {
    wrap(<DigitalResourceCard resource={pdfResource} onOpen={vi.fn()} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('renders the resource title', () => {
    wrap(<DigitalResourceCard resource={pdfResource} onOpen={vi.fn()} />);
    expect(screen.getByText('Physics Study Guide')).toBeTruthy();
  });

  it('renders the author name', () => {
    wrap(<DigitalResourceCard resource={pdfResource} onOpen={vi.fn()} />);
    expect(screen.getByText('Prof. Osei')).toBeTruthy();
  });

  it('renders PDF badge for pdf resource type', () => {
    wrap(<DigitalResourceCard resource={pdfResource} onOpen={vi.fn()} />);
    expect(screen.getByText('PDF')).toBeTruthy();
  });

  it('renders Open button', () => {
    wrap(<DigitalResourceCard resource={pdfResource} onOpen={vi.fn()} />);
    expect(screen.getByText('Open')).toBeTruthy();
  });

  it('calls onOpen with resource when Open button clicked', () => {
    const onOpen = vi.fn();
    wrap(<DigitalResourceCard resource={pdfResource} onOpen={onOpen} />);
    fireEvent.click(screen.getByTestId('button'));
    expect(onOpen).toHaveBeenCalledWith(pdfResource);
  });

  it('renders description icon for pdf resource type', () => {
    wrap(<DigitalResourceCard resource={pdfResource} onOpen={vi.fn()} />);
    expect(screen.getByTestId('icon-description')).toBeTruthy();
  });

  it('renders description icon for ebook resource type', () => {
    const ebookRes = { ...pdfResource, resource_type: 'ebook' };
    wrap(<DigitalResourceCard resource={ebookRes} onOpen={vi.fn()} />);
    expect(screen.getByTestId('icon-description')).toBeTruthy();
  });

  it('renders VIDEO badge for video resource type', () => {
    const videoRes = { ...pdfResource, resource_type: 'video' };
    wrap(<DigitalResourceCard resource={videoRes} onOpen={vi.fn()} />);
    expect(screen.getByText('VIDEO')).toBeTruthy();
  });

  it('renders videocam icon for video resource type', () => {
    const videoRes = { ...pdfResource, resource_type: 'video' };
    wrap(<DigitalResourceCard resource={videoRes} onOpen={vi.fn()} />);
    expect(screen.getByTestId('icon-videocam')).toBeTruthy();
  });

  it('renders DOCUMENT badge for unknown resource type', () => {
    const unknownRes = { ...pdfResource, resource_type: null };
    wrap(<DigitalResourceCard resource={unknownRes} onOpen={vi.fn()} />);
    expect(screen.getByText('DOCUMENT')).toBeTruthy();
  });

  it('renders insert drive file icon for unknown resource type', () => {
    const unknownRes = { ...pdfResource, resource_type: null };
    wrap(<DigitalResourceCard resource={unknownRes} onOpen={vi.fn()} />);
    expect(screen.getByTestId('icon-insert-drive-file')).toBeTruthy();
  });

  it('renders authors joined by comma when author is undefined', () => {
    const res = { ...pdfResource, author: undefined, authors: ['John', 'Mary'] };
    wrap(<DigitalResourceCard resource={res} onOpen={vi.fn()} />);
    expect(screen.getByText('John, Mary')).toBeTruthy();
  });

  it('renders Unknown Author when no author info', () => {
    const res = { ...pdfResource, author: undefined, authors: undefined };
    wrap(<DigitalResourceCard resource={res} onOpen={vi.fn()} />);
    expect(screen.getByText('Unknown Author')).toBeTruthy();
  });

  it('renders EBOOK badge for ebook resource type', () => {
    const ebookRes = { ...pdfResource, resource_type: 'ebook' };
    wrap(<DigitalResourceCard resource={ebookRes} onOpen={vi.fn()} />);
    expect(screen.getByText('EBOOK')).toBeTruthy();
  });
});
