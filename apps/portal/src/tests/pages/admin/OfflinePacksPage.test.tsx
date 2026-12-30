import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';

interface Pack { id: string; name: string; description?: string; file_count?: number; size_bytes?: number; download_count?: number; is_published?: boolean }

const state = vi.hoisted(() => ({
  value: { packs: [] as Pack[] | undefined, canDownload: false, isLoading: false, error: null as Error | null },
}));

vi.mock('@/hooks/useOfflinePacks', () => ({ useOfflinePacks: () => state.value }));
vi.mock('@/components/offline/PwaOfflineStoragePanel', () => ({ PwaOfflineStoragePanel: () => null }));

import OfflinePacksPage from '@/pages/admin/OfflinePacksPage';

const stat = (t: string) => screen.getAllByText(t)[0].parentElement?.nextElementSibling?.textContent;

describe('OfflinePacksPage', () => {
  beforeEach(() => {
    state.value = { packs: [], canDownload: false, isLoading: false, error: null };
  });

  it('shows a progress indicator while packs load', () => {
    state.value = { ...state.value, packs: undefined, isLoading: true };
    render(<OfflinePacksPage />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('shows the failure title when the packs read fails', () => {
    state.value = { ...state.value, packs: undefined, error: new Error('down') };
    render(<OfflinePacksPage />);
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.queryByText('Total Packs')).toBeNull();
  });

  it('shows the no-packs message and 0 B total when there are none', () => {
    render(<OfflinePacksPage />);
    expect(screen.getByText('No offline packs available')).toBeInTheDocument();
    expect(stat('Total Size')).toBe('0 B');
  });

  it('totals size and downloads, formats sizes, and keeps download disabled without permission', () => {
    state.value = {
      ...state.value,
      packs: [
        { id: 'p1', name: 'Grade 4 Science', file_count: 12, size_bytes: 2 * 1024 * 1024, download_count: 5, is_published: true },
        { id: 'p2', name: 'Kiswahili Readers', size_bytes: 1536, is_published: false },
      ],
    };
    render(<OfflinePacksPage />);
    expect(stat('Total Packs')).toBe('2');
    expect(stat('Published')).toBe('1');
    expect(stat('Total Size')).toBe('2.0 MB');
    expect(stat('Downloads')).toBe('5');
    const readers = screen.getByRole('row', { name: /Kiswahili Readers/ });
    expect(within(readers).getByText('1.5 KB')).toBeInTheDocument();
    expect(within(readers).getByRole('button', { name: /Content unavailable/ })).toBeDisabled();
  });
});
