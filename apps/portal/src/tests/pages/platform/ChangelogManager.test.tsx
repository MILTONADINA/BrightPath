import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { ChangelogEntry } from '@/hooks/usePlatformSettings';

const state = vi.hoisted(() => ({
  entries: undefined as ChangelogEntry[] | undefined,
  isLoading: false,
  error: null as Error | null,
  mutate: vi.fn<(entry: ChangelogEntry) => void>(),
}));

vi.mock('@/hooks/usePlatformSettings', () => {
  const mutation = { mutate: state.mutate };
  return {
    useChangelogEntries: () => ({ data: state.entries, isLoading: state.isLoading, error: state.error }),
    useSaveChangelogEntry: () => mutation,
  };
});

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <div data-testid="layout">{children}</div>,
}));

import ChangelogManager from '@/pages/platform/ChangelogManager';

const published: ChangelogEntry = {
  id: 'e-1',
  version: '2.5.0',
  title: 'Offline attendance',
  content: '• Mark attendance without signal',
  type: 'feature',
  is_published: true,
  published_at: '2026-04-10T12:00:00.000Z',
  created_at: '2026-04-01T12:00:00.000Z',
};
const draft: ChangelogEntry = {
  id: 'e-2',
  version: '2.5.1',
  title: 'Token rotation',
  content: '• Rotate refresh tokens',
  type: 'security',
  is_published: false,
  created_at: '2026-05-02T12:00:00.000Z',
};

function statValue(title: string) {
  const card = screen.getByText(title).closest('.MuiPaper-root');
  if (!(card instanceof HTMLElement)) throw new Error(`no card for ${title}`);
  return card;
}

beforeEach(() => {
  state.entries = [published, draft];
  state.isLoading = false;
  state.error = null;
  state.mutate.mockReset();
});

describe('ChangelogManager', () => {
  it('shows only a progress indicator while entries load', () => {
    state.isLoading = true;
    state.entries = undefined;
    render(<ChangelogManager />);
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Changelog' })).toBeNull();
  });

  it('shows the load-failure state when the changelog read fails', () => {
    state.error = new Error('changelog read failed');
    state.entries = undefined;
    render(<ChangelogManager />);
    expect(screen.getByText('Failed to load')).toBeInTheDocument();
    expect(screen.getByText('Please try again or contact support.')).toBeInTheDocument();
    expect(screen.queryByText('Total Entries')).toBeNull();
  });

  it('labels itself a read-only placeholder with publishing disabled', () => {
    render(<ChangelogManager />);
    expect(screen.getByRole('heading', { name: 'Changelog' })).toBeInTheDocument();
    expect(screen.getByText('Read-only placeholder; durable changelog publishing is not available')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /publishing unavailable/i })).toBeDisabled();
  });

  it('counts total, published and draft entries', () => {
    render(<ChangelogManager />);
    expect(within(statValue('Total Entries')).getByText('2')).toBeInTheDocument();
    expect(within(statValue('Published')).getByText('1')).toBeInTheDocument();
    expect(within(statValue('Drafts')).getByText('1')).toBeInTheDocument();
  });

  it('shows zero counts and no entry cards for an empty changelog', () => {
    state.entries = [];
    render(<ChangelogManager />);
    expect(within(statValue('Total Entries')).getByText('0')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
  });

  it('renders each entry with version, title, type, content and its published or created date', () => {
    render(<ChangelogManager />);
    expect(screen.getByText('2.5.0')).toBeInTheDocument();
    expect(screen.getByText('Offline attendance')).toBeInTheDocument();
    expect(screen.getByText('feature')).toBeInTheDocument();
    expect(screen.getByText('• Mark attendance without signal')).toBeInTheDocument();
    expect(screen.getByText('Published Apr 10, 2026')).toBeInTheDocument();

    expect(screen.getByText('Token rotation')).toBeInTheDocument();
    expect(screen.getByText('security')).toBeInTheDocument();
    expect(screen.getByText('Draft')).toBeInTheDocument();
    expect(screen.getByText('Created May 2, 2026')).toBeInTheDocument();
  });

  it('offers Publish only on drafts, and every mutating control is disabled so nothing is saved', () => {
    render(<ChangelogManager />);
    const publish = screen.getAllByRole('button', { name: /^publish$/i });
    expect(publish).toHaveLength(1);
    expect(publish[0]).toBeDisabled();
    screen.getAllByRole('button', { name: 'Edit' }).forEach((b) => expect(b).toBeDisabled());
    screen.getAllByRole('button', { name: 'Delete' }).forEach((b) => expect(b).toBeDisabled());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(state.mutate).not.toHaveBeenCalled();
  });
});
