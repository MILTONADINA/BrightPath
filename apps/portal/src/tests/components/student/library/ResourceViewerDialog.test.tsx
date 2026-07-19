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

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialog-content" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialog-header" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialog-title" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialog-description" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => (
    <button data-testid="button" onClick={onClick} {...props}>{children}</button>
  ),
}));

vi.mock('@mui/icons-material', () => ({
  Description: (props: any) => <svg data-testid="icon-description" {...props} />,
  Videocam: (props: any) => <svg data-testid="icon-videocam" {...props} />,
  InsertDriveFile: (props: any) => <svg data-testid="icon-insert-drive-file" {...props} />,
  OpenInNew: (props: any) => <svg data-testid="icon-open-in-new" {...props} />,
}));

import { ResourceViewerDialog } from '@/components/student/library/ResourceViewerDialog';
import type { BookWithDetails } from '@/components/student/library/types';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const pdfResource: BookWithDetails = {
  id: 'res-1',
  tenant_id: 't1',
  school_id: 's1',
  title: 'Physics Textbook',
  resource_type: 'pdf',
  resource_url: 'https://example.com/physics.pdf',
  is_available: true,
  is_digital: true,
};

const videoResource: BookWithDetails = {
  id: 'res-2',
  tenant_id: 't1',
  school_id: 's1',
  title: 'Chemistry Lab Video',
  resource_type: 'video',
  resource_url: 'https://example.com/chem.mp4',
  is_available: true,
  is_digital: true,
};

describe('ResourceViewerDialog', () => {
  it('renders nothing when resource is null', () => {
    const { container } = wrap(
      <ResourceViewerDialog open={true} onOpenChange={vi.fn()} resource={null} />
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders nothing when open is false', () => {
    const { container } = wrap(
      <ResourceViewerDialog open={false} onOpenChange={vi.fn()} resource={pdfResource} />
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open and resource provided', () => {
    wrap(<ResourceViewerDialog open={true} onOpenChange={vi.fn()} resource={pdfResource} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('renders resource title in dialog title', () => {
    wrap(<ResourceViewerDialog open={true} onOpenChange={vi.fn()} resource={pdfResource} />);
    expect(screen.getByText('Physics Textbook')).toBeTruthy();
  });

  it('renders PDF resource type in description', () => {
    wrap(<ResourceViewerDialog open={true} onOpenChange={vi.fn()} resource={pdfResource} />);
    expect(screen.getByText('PDF Resource')).toBeTruthy();
  });

  it('renders iframe for pdf resource with url', () => {
    wrap(<ResourceViewerDialog open={true} onOpenChange={vi.fn()} resource={pdfResource} />);
    const iframe = screen.getByTitle('Physics Textbook');
    expect(iframe.tagName).toBe('IFRAME');
  });

  it('renders PDF placeholder when pdf resource has no url', () => {
    const noUrlPdf = { ...pdfResource, resource_url: undefined };
    wrap(<ResourceViewerDialog open={true} onOpenChange={vi.fn()} resource={noUrlPdf} />);
    expect(screen.getByText('PDF viewer placeholder')).toBeTruthy();
  });

  it('renders Resource URL not available when pdf has no url', () => {
    const noUrlPdf = { ...pdfResource, resource_url: undefined };
    wrap(<ResourceViewerDialog open={true} onOpenChange={vi.fn()} resource={noUrlPdf} />);
    expect(screen.getByText('Resource URL not available')).toBeTruthy();
  });

  it('renders description icon in pdf placeholder', () => {
    const noUrlPdf = { ...pdfResource, resource_url: undefined };
    wrap(<ResourceViewerDialog open={true} onOpenChange={vi.fn()} resource={noUrlPdf} />);
    expect(screen.getByTestId('icon-description')).toBeTruthy();
  });

  it('renders video element for video resource with url', () => {
    wrap(<ResourceViewerDialog open={true} onOpenChange={vi.fn()} resource={videoResource} />);
    const video = screen.getByLabelText('Chemistry Lab Video');
    expect(video.tagName).toBe('VIDEO');
  });

  it('renders VIDEO resource type in description', () => {
    wrap(<ResourceViewerDialog open={true} onOpenChange={vi.fn()} resource={videoResource} />);
    expect(screen.getByText('VIDEO Resource')).toBeTruthy();
  });

  it('renders video placeholder when video resource has no url', () => {
    const noUrlVideo = { ...videoResource, resource_url: undefined };
    wrap(<ResourceViewerDialog open={true} onOpenChange={vi.fn()} resource={noUrlVideo} />);
    expect(screen.getByText('Video player placeholder')).toBeTruthy();
  });

  it('renders videocam icon in video placeholder', () => {
    const noUrlVideo = { ...videoResource, resource_url: undefined };
    wrap(<ResourceViewerDialog open={true} onOpenChange={vi.fn()} resource={noUrlVideo} />);
    expect(screen.getByTestId('icon-videocam')).toBeTruthy();
  });

  it('renders unknown resource type message for unrecognized types', () => {
    const unknownRes = { ...pdfResource, resource_type: 'audio' };
    wrap(<ResourceViewerDialog open={true} onOpenChange={vi.fn()} resource={unknownRes} />);
    expect(screen.getByText('Unknown resource type')).toBeTruthy();
  });

  it('renders insert drive file icon for unknown resource type', () => {
    const unknownRes = { ...pdfResource, resource_type: 'audio' };
    wrap(<ResourceViewerDialog open={true} onOpenChange={vi.fn()} resource={unknownRes} />);
    expect(screen.getByTestId('icon-insert-drive-file')).toBeTruthy();
  });

  it('renders Open in New Tab button for unknown type with url', () => {
    const unknownRes = { ...pdfResource, resource_type: 'audio', resource_url: 'https://example.com/audio.mp3' };
    wrap(<ResourceViewerDialog open={true} onOpenChange={vi.fn()} resource={unknownRes} />);
    expect(screen.getByText('Open in New Tab')).toBeTruthy();
  });

  it('renders ebook resource with iframe', () => {
    const ebookRes = { ...pdfResource, resource_type: 'ebook', title: 'Ebook Title' };
    wrap(<ResourceViewerDialog open={true} onOpenChange={vi.fn()} resource={ebookRes} />);
    expect(screen.getByTitle('Ebook Title')).toBeTruthy();
  });

  it('does NOT open a javascript: resource_url and shows an error toast', async () => {
    const { toast } = await import('sonner');
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    // eslint-disable-next-line no-script-url
    const evilRes = { ...pdfResource, resource_type: 'audio', resource_url: 'javascript:alert(document.cookie)' };
    wrap(<ResourceViewerDialog open={true} onOpenChange={vi.fn()} resource={evilRes} />);
    fireEvent.click(screen.getByText('Open in New Tab'));
    expect(openSpy).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalled();
    openSpy.mockRestore();
  });

  it('opens a valid https resource_url via window.open', async () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const okRes = { ...pdfResource, resource_type: 'audio', resource_url: 'https://example.com/audio.mp3' };
    wrap(<ResourceViewerDialog open={true} onOpenChange={vi.fn()} resource={okRes} />);
    fireEvent.click(screen.getByText('Open in New Tab'));
    expect(openSpy).toHaveBeenCalledWith('https://example.com/audio.mp3', '_blank', 'noopener,noreferrer');
    openSpy.mockRestore();
  });
});
