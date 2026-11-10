import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { levelScreenState, versionLine } from '@/lib/academic/level-structure-screen-state';

const getMock = vi.hoisted(() => vi.fn());

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: { get: (...args: unknown[]) => getMock(...args) },
}));

import LevelStructurePage from '@/pages/academic/LevelStructurePage';

const ROWS = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    organization_id: '22222222-2222-4222-8222-222222222222',
    institution_type: 'SECONDARY',
    version: 1,
    effective_from: '2027-01-11',
    effective_to: '2027-09-01',
    supersedes_id: null,
    is_legacy: true,
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    organization_id: '22222222-2222-4222-8222-222222222222',
    institution_type: 'SECONDARY',
    version: 2,
    effective_from: '2027-09-01',
    effective_to: null,
    supersedes_id: '11111111-1111-4111-8111-111111111111',
    is_legacy: false,
  },
];

describe('US-24.1 / FR-007 level structure screen', () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  it('US-24.1: lists each version with its start date and the version that replaced it', async () => {
    getMock.mockResolvedValueOnce({ data: { data: ROWS } });
    render(<LevelStructurePage />);
    expect(await screen.findByText('Version 1 from 2027-01-11, until 2027-09-01 (migrated from the earlier flat list)')).toBeTruthy();
    expect(screen.getByText('Version 2 from 2027-09-01, current')).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Level structure versions' })).toBeTruthy();
  });

  it('FR-007: an empty school sees the plain "No levels yet" state, not a blank page', async () => {
    getMock.mockResolvedValueOnce({ data: { data: [] } });
    render(<LevelStructurePage />);
    expect(await screen.findByText(/No levels yet/)).toBeTruthy();
  });

  it('FR-007: a failed read shows an error alert with a retry that issues the read again', async () => {
    getMock.mockRejectedValueOnce({ response: { status: 500 } });
    getMock.mockResolvedValueOnce({ data: { data: ROWS } });
    render(<LevelStructurePage />);
    const retry = await screen.findByRole('button', { name: 'Try again' });
    fireEvent.click(retry);
    expect(await screen.findByText('Version 2 from 2027-09-01, current')).toBeTruthy();
    expect(getMock).toHaveBeenCalledTimes(2);
  });

  it('FR-007: a 403 from the server shows the denied state and no structure data', async () => {
    getMock.mockRejectedValueOnce({ response: { status: 403 } });
    render(<LevelStructurePage />);
    expect(await screen.findByText(/do not have permission/)).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Level structure versions' })).toBeNull();
  });

  it('FR-007: while loading a status region is announced and no data is shown', () => {
    getMock.mockReturnValueOnce(new Promise(() => undefined));
    render(<LevelStructurePage />);
    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.getByLabelText('Loading level structure')).toBeTruthy();
  });

  it('FR-006: offline shows an explicit offline state and says nothing is saved on the device', async () => {
    getMock.mockReturnValue(new Promise(() => undefined));
    const spy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    render(<LevelStructurePage />);
    expect(await screen.findByText(/Nothing is saved on this device/)).toBeTruthy();
    spy.mockRestore();
  });

  it('FR-006: the screen and its state helper use no browser storage, service worker or offline queue', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const root = join(here, '..', '..', '..');
    const files = [
      join(root, 'pages', 'academic', 'LevelStructurePage.tsx'),
      join(root, 'lib', 'academic', 'level-structure-screen-state.ts'),
    ];
    for (const file of files) {
      const source = readFileSync(file, 'utf8');
      expect(source).not.toMatch(/localStorage|sessionStorage|indexedDB|serviceWorker|caches\./);
      expect(source).not.toMatch(/offline-queue|queue-manager|useOffline/);
    }
  });
});

describe('FR-007 level screen state rules', () => {
  it('orders offline ahead of loading and any stale data, and classifies server errors', () => {
    expect(levelScreenState({ loading: true, online: true, failed: false, count: 0 })).toBe('loading');
    expect(levelScreenState({ loading: true, online: false, failed: false, count: 0 })).toBe('offline');
    expect(levelScreenState({ loading: false, online: false, failed: false, count: 3 })).toBe('offline');
    expect(levelScreenState({ loading: false, online: true, httpStatus: 403, failed: true, count: 0 })).toBe('denied');
    expect(levelScreenState({ loading: false, online: true, failed: true, count: 0 })).toBe('error');
    expect(levelScreenState({ loading: false, online: true, failed: false, count: 0 })).toBe('empty');
    expect(levelScreenState({ loading: false, online: true, failed: false, count: 2 })).toBe('ready');
  });

  it('US-24.1: a version without an end date reads as current, not as an open-ended guess', () => {
    expect(versionLine({ ...ROWS[1], is_legacy: false })).toBe('Version 2 from 2027-09-01, current');
  });
});
