/**
 * BM-229: the marking screen names each class from the markable-classes read,
 * which it already needs, so it depends on no second class list and never shows
 * a cut-off id as a name. This says nothing about release admission:
 * markable-classes has no release catalogue row. Only the transport is stubbed.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: http }));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' }, isLoading: false }),
}));
vi.mock('@/hooks/useStableTenantDay', () => ({ useStableTenantDay: () => '2026-11-10' }));

import ConfiguredSessionMark from '@/pages/attendance/ConfiguredSessionMark';

const COHORT = '33333333-3333-4333-8333-333333333333';
const policy = {
  id: '55555555-5555-4555-8555-555555555555',
  configuration: { sessions: [{ id: 'morning' }], statuses: ['PRESENT', 'ABSENT'] },
};

let markableFails = false;

beforeEach(() => {
  markableFails = false;
  http.get.mockReset();
  http.get.mockImplementation(async (url: string) => {
    if (url === '/attendance/policies/current') return { data: policy };
    if (url === '/attendance/markable-classes') {
      if (markableFails) throw new Error('down');
      return {
        data: {
          data: [{ id: COHORT, name: 'Grade 4 Blue' }],
          meta: { hasMore: false, nextCursor: null },
        },
      };
    }
    throw new Error('RELEASE_AUTHORITY_UNAVAILABLE');
  });
});

const renderPage = () =>
  render(
    <MemoryRouter>
      <ConfiguredSessionMark />
    </MemoryRouter>,
  );

describe('BM-229 the marking screen shows class names', () => {
  it('offers each class by its name and reads no other class list', async () => {
    renderPage();
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: /^(Class|Cohort)/ }));
    expect(await screen.findByRole('option', { name: 'Grade 4 Blue' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: COHORT.slice(0, 8) })).toBeNull();
    expect(http.get.mock.calls.map(([url]) => url)).not.toContain('/classes');
  });

  it('shows a failed read as a failure with a retry, never as an empty list', async () => {
    markableFails = true;
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    markableFails = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('combobox', { name: /^(Class|Cohort)/ })).toBeInTheDocument();
  });
});
