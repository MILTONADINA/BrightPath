/**
 * Feature 89 FR-022-AC5: the slot form offers the offerings mapped to the chosen
 * class section and sends the chosen one. No menu entry while the tab is unreleased.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { get } = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }) }));

import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { buildNavigationItems } from '@/hooks/useRoleNavigation/useRoleNavigation';
import { DraftSlotForm } from './DraftSlotForm';

const HREF = '/scheduling/timetable-authoring';
const offered = (ids: string[]) =>
  filterNavigation(
    buildNavigationItems(() => true, 'development'),
    { status: 'ready', admitted: new Set(ids), fetchedAtMs: Date.now() },
    { mode: 'development' },
  ).items.map((item) => item.href);

const onAdd = vi.fn();
const options = {
  classes: [{ id: 'sec-1', label: 'Year 1 A' }],
  subjects: [{ id: 'sub-1', label: 'Networks' }],
  teachers: [],
  rooms: [],
  roomsAvailable: true,
};

function show() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <DraftSlotForm options={options} timezone="Africa/Nairobi" defaultDateFrom="2027-01-04"
        defaultDateTo="2027-04-02" disabled={false} onAdd={onAdd} />
    </QueryClientProvider>,
  );
}

async function pick(user: ReturnType<typeof userEvent.setup>, field: RegExp, option: string) {
  await user.click(screen.getByRole('combobox', { name: field }));
  await user.click(await screen.findByRole('option', { name: option }));
}

describe('FR-022-AC5 draft slot offering', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows no menu entry for the tab the release profile has not enabled', () => {
    expect(offered(['timetable.draft'])).not.toContain(HREF);
    expect(offered(['timetable.view'])).not.toContain(HREF);
  });

  it('sends the offering picked for the chosen class section', async () => {
    get.mockResolvedValue({ data: { items: [{ id: 'offering-1', label: 'BIT101 Networks' }] } });
    const user = userEvent.setup();
    show();
    await pick(user, /Class/, 'Year 1 A');
    await pick(user, /Subject/, 'Networks');
    await waitFor(() => expect(get).toHaveBeenCalledWith('/timetables/options/offerings', {
      params: { class_section_id: 'sec-1' },
    }));
    await pick(user, /Course offering/, 'BIT101 Networks');
    await user.type(screen.getByLabelText(/Start/), '08:00');
    await user.type(screen.getByLabelText(/^End/), '09:00');
    await user.click(screen.getByRole('button', { name: 'Add slot' }));
    expect(onAdd).toHaveBeenCalledWith(
      expect.objectContaining({ class_section_id: 'sec-1', offering_version_id: 'offering-1' }),
    );
  });

  it('does not show a failed offering read as none mapped', async () => {
    get.mockRejectedValue(new Error('offline'));
    const user = userEvent.setup();
    show();
    await pick(user, /Class/, 'Year 1 A');
    expect(await screen.findByText('Could not load. Try again.')).toBeInTheDocument();
    expect(screen.queryByText('No offering is mapped to this class section.')).toBeNull();
  });
});
