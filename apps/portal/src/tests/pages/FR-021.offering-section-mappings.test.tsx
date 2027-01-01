/**
 * Feature 89 FR-021 (J086): the menu entry follows the named grant, and the
 * screen maps what was chosen from the two lists. No typed id.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import OfferingSectionMappingsPage from '@/pages/tertiary/offering-section-mappings/OfferingSectionMappingsPage';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'school-1' }),
}));

const HREF = '/tertiary/offering-section-mappings';

/** What GET /me/capabilities publishes for a holder of these named grants. */
const offered = (ids: string[]) =>
  filterNavigation(
    buildNavigationItems(() => true, 'development'),
    { status: 'ready', admitted: new Set(ids), fetchedAtMs: Date.now() },
    { mode: 'development' },
  ).items.map((item) => item.href);

const page = (items: unknown[]) => ({ data: { items, next_cursor: null, pagination: 'LIVE_KEYSET' } });

function show() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <OfferingSectionMappingsPage />
    </QueryClientProvider>,
  );
}

describe('FR-021 offering section mappings', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
  });

  it('offers the menu entry to a holder of the named grant only', () => {
    expect(offered(['academic.timetable.manage'])).toContain(HREF);
    expect(offered(['TERTIARY_OFFERING_CREATE'])).not.toContain(HREF);
    expect(offered([])).not.toContain(HREF);
  });

  it('maps the offering and section picked from the lists', async () => {
    api.get.mockImplementation(async (url: string) => {
      if (url.endsWith('/offerings')) return page([{ id: 'offering-1', label: 'BIT101 Networks' }]);
      if (url.endsWith('/class-sections')) return page([{ id: 'section-1', label: 'Year 1 A' }]);
      return page([]);
    });
    api.post.mockResolvedValue({ data: {} });
    show();

    fireEvent.mouseDown(await screen.findByRole('combobox', { name: /Course offering/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'BIT101 Networks' }));
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: /Class section/ }));
    fireEvent.click(await screen.findByRole('option', { name: 'Year 1 A' }));
    fireEvent.click(screen.getByRole('button', { name: 'Map offering to section' }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(`${HREF}/schools/school-1`, {
        intent_id: expect.any(String),
        offering_id: 'offering-1',
        class_section_id: 'section-1',
      }),
    );
  });

  it('says a mapping waits for a second person until it is confirmed', async () => {
    const row = { id: 'm-1', offering_label: 'BIT101 Networks', class_section_name: 'Year 1 A' };
    api.get.mockImplementation(async (url: string) =>
      url === `${HREF}/schools/school-1`
        ? page([{ ...row, confirmed_at: null }, { ...row, id: 'm-2', confirmed_at: '2027-01-01T00:00:00Z' }])
        : page([]),
    );
    show();
    expect(await screen.findByText('Awaiting confirmation by another person')).toBeTruthy();
    expect(screen.getByText('In force')).toBeTruthy();
  });

  it('does not show a failed read as an empty list', async () => {
    api.get.mockRejectedValue(new Error('offline'));
    show();
    await waitFor(() => expect(screen.getAllByText('Could not load. Try again.').length).toBeGreaterThan(0));
    expect(screen.queryByText('No offering is mapped to a class section yet.')).toBeNull();
  });
});
