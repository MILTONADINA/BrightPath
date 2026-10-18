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

vi.mock('date-fns', () => ({
  formatDistanceToNow: () => '2 days ago',
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <p>{children}</p>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <h2>{children}</h2>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled}>{children}</button>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => <span data-testid="badge" data-variant={variant}>{children}</span>,
}));

import { OfflinePackCard } from '@/components/offline/OfflinePackCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockPack = {
  id: 'pack1',
  name: 'Math Curriculum Pack',
  description: 'All math materials for Grade 10',
  file_count: 25,
  size_bytes: 5242880, // 5 MB
  published_at: '2025-01-10T00:00:00Z',
  download_count: 142,
};

describe('OfflinePackCard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <OfflinePackCard pack={mockPack} onDownload={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('renders pack name', () => {
    wrap(<OfflinePackCard pack={mockPack} onDownload={vi.fn()} />);
    expect(screen.getByText('Math Curriculum Pack')).toBeTruthy();
  });

  it('renders pack description', () => {
    wrap(<OfflinePackCard pack={mockPack} onDownload={vi.fn()} />);
    expect(screen.getByText('All math materials for Grade 10')).toBeTruthy();
  });

  it('renders file count', () => {
    wrap(<OfflinePackCard pack={mockPack} onDownload={vi.fn()} />);
    expect(screen.getByText(/25 files/)).toBeTruthy();
  });

  it('renders formatted size in MB', () => {
    wrap(<OfflinePackCard pack={mockPack} onDownload={vi.fn()} />);
    expect(screen.getByText(/5\.0 MB/)).toBeTruthy();
  });

  it('renders download count badge', () => {
    wrap(<OfflinePackCard pack={mockPack} onDownload={vi.fn()} />);
    expect(screen.getByText('142')).toBeTruthy();
  });

  it('renders published date', () => {
    wrap(<OfflinePackCard pack={mockPack} onDownload={vi.fn()} />);
    expect(screen.getByText(/Published 2 days ago/)).toBeTruthy();
  });

  it('disables download while the backend serves analytics only', () => {
    wrap(<OfflinePackCard pack={mockPack} onDownload={vi.fn()} />);
    expect(screen.getByText('Content download unavailable')).toBeTruthy();
    expect((screen.getByTestId('button') as HTMLButtonElement).disabled).toBe(true);
  });

  it('calls onDownload only when a real content download is available', () => {
    const onDownload = vi.fn();
    wrap(<OfflinePackCard pack={mockPack} onDownload={onDownload} downloadAvailable />);
    fireEvent.click(screen.getByTestId('button'));
    expect(onDownload).toHaveBeenCalledWith('pack1');
  });

  it('button is disabled when isDownloading=true', () => {
    wrap(<OfflinePackCard pack={mockPack} onDownload={vi.fn()} isDownloading downloadAvailable />);
    const btn = screen.getByTestId('button') as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
  });

  it('shows Downloading... text when isDownloading=true', () => {
    wrap(<OfflinePackCard pack={mockPack} onDownload={vi.fn()} isDownloading downloadAvailable />);
    expect(screen.getByText('Downloading...')).toBeTruthy();
  });

  it('labels a listed pack whose content files are unavailable', () => {
    wrap(<OfflinePackCard pack={mockPack} onDownload={vi.fn()} />);
    expect(screen.getByText(/listed for planning; content files are not yet available/i)).toBeTruthy();
    expect(screen.queryByText(/Works offline/)).toBeNull();
  });

  it('renders single file text correctly', () => {
    const singleFilePack = { ...mockPack, file_count: 1 };
    wrap(<OfflinePackCard pack={singleFilePack} onDownload={vi.fn()} />);
    expect(screen.getByText(/1 file/)).toBeTruthy();
    expect(screen.queryByText(/1 files/)).toBeNull();
  });

  it('handles null size_bytes with Unknown size', () => {
    const noSizePack = { ...mockPack, size_bytes: null };
    wrap(<OfflinePackCard pack={noSizePack} onDownload={vi.fn()} />);
    expect(screen.getByText('Unknown size')).toBeTruthy();
  });

  it('handles null published_at by not showing published date', () => {
    const noDatePack = { ...mockPack, published_at: null };
    wrap(<OfflinePackCard pack={noDatePack} onDownload={vi.fn()} />);
    expect(screen.queryByText(/Published/)).toBeNull();
  });
});
