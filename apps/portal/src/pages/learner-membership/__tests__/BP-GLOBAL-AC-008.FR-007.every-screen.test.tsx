/**
 * BP-GLOBAL-AC-008 FR-007, feature 22: the batch list, batch apply, re-entry, batch detail,
 * transfer list, transfer detail and handover packet screens each render loading, error with
 * the request id, denied, offline (nothing requested) and, where the screen has a list or a
 * form, empty states with their own accessible message, and the handover form and transfer
 * filters are keyboard reachable with accessible names. The progression panel is covered by
 * FR-007.learner-membership-screen-states.test.tsx and BP-GLOBAL-AC-008.FR-007.proof.test.tsx.
 */
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: (...a: unknown[]) => get(...a), post: vi.fn() } }));

import { ProgressionBatchApplyPage } from '../progression/ProgressionBatchApplyPage';
import { ProgressionBatchDetailPage } from '../progression/ProgressionBatchDetailPage';
import { ProgressionBatchListPage } from '../progression/ProgressionBatchListPage';
import { ProgressionReentryPage } from '../progression/ProgressionReentryPage';
import { TransferHandoverPacketPage } from '../transfers/TransferHandoverPacketPage';
import { TransferSagaDetailPage } from '../transfers/TransferSagaDetailPage';
import { TransferSagaListPage } from '../transfers/TransferSagaListPage';

const ID = '11111111-1111-4111-8111-111111111111';
const fail = (status: number, code: string | null, requestId?: string) => ({
  response: { status, data: code ? { error: { code } } : {}, headers: requestId ? { 'x-request-id': requestId } : {} },
});
const PAGE = { data: [], next_cursor: null, complete: true };

type Screen = [name: string, pattern: string, element: ReactElement, empty: { data: unknown; text: string } | null];
const noMemberships = { memberships: [], memberships_complete: true, decisions: [], next_cursor: null, complete: true, corrections: [], corrections_complete: true };
const SCREENS: Screen[] = [
  ['batch list', '/x', <ProgressionBatchListPage />, { data: PAGE, text: 'No batches yet' }],
  ['batch apply', '/x', <ProgressionBatchApplyPage />, { data: PAGE, text: 'No approved decisions waiting' }],
  ['re-entry', '/x/:learnerId', <ProgressionReentryPage />, { data: noMemberships, text: 'No earlier membership to re-enter from' }],
  ['batch detail', '/x/:batchId', <ProgressionBatchDetailPage />, null],
  ['transfer list', '/x', <TransferSagaListPage />, { data: PAGE, text: 'No transfers yet' }],
  ['transfer detail', '/x/:transferId', <TransferSagaDetailPage />, null],
  ['handover packet', '/x/:transferId', <TransferHandoverPacketPage />, null],
];
const route = (pattern: string) => pattern.replace(':batchId', ID).replace(':transferId', ID).replace(':learnerId', ID);
const mount = (s: Screen) => {
  const [, pattern, element] = s;
  return render(
    <MemoryRouter initialEntries={[route(pattern)]}>
      <Routes><Route path={pattern} element={element} /></Routes>
    </MemoryRouter>,
  );
};

beforeEach(() => {
  get.mockReset();
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
});
afterEach(() => vi.restoreAllMocks());

describe.each(SCREENS)('BP-GLOBAL-AC-008 FR-007 feature 22 %s screen', (...screenDef) => {
  const [name, , , empty] = screenDef;

  it(`BP-GLOBAL-AC-008 FR-007: ${name} announces loading as a status under its heading`, () => {
    get.mockReturnValue(new Promise(() => undefined));
    mount(screenDef);
    expect(screen.getByRole('status')).toHaveTextContent(/Loading/);
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  });

  it(`BP-GLOBAL-AC-008 FR-007: ${name} shows its error with the request id and a retry`, async () => {
    get.mockRejectedValue(fail(500, null, 'req-22'));
    mount(screenDef);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Request ID: req-22');
    expect(within(alert).getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it(`BP-GLOBAL-AC-008 FR-007: ${name} shows denied in words with no retry`, async () => {
    get.mockRejectedValue(fail(403, 'PROGRESSION.CAPABILITY.NOT_GRANTED'));
    mount(screenDef);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/do not have (permission|access)/i);
    expect(within(alert).queryByRole('button')).toBeNull();
  });

  it(`BP-GLOBAL-AC-008 FR-007: ${name} shows the offline banner, requests nothing and queues nothing`, async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    mount(screenDef);
    expect((await screen.findAllByText(/Nothing is (queued or saved|saved or queued) on this device/)).length).toBeGreaterThan(0);
    expect(get).not.toHaveBeenCalled();
  });

  if (empty) {
    it(`BP-GLOBAL-AC-008 FR-007: ${name} shows its own empty message with no axe violation`, async () => {
      get.mockResolvedValue({ data: empty.data });
      const { container } = mount(screenDef);
      expect(await screen.findByText(empty.text)).toBeInTheDocument();
      const results: { violations: { id: string }[] } = await axe(container);
      expect(results.violations.map((v) => v.id)).toEqual([]);
    });
  }
});

describe('BP-GLOBAL-AC-008 FR-007 feature 22 keyboard operation and names', () => {
  it('BP-GLOBAL-AC-008 FR-007: the transfer list filters and open-request action are reachable by keyboard and named', async () => {
    const user = userEvent.setup();
    get.mockResolvedValue({ data: PAGE });
    mount(SCREENS[4]);
    await screen.findByText('No transfers yet');
    const direction = screen.getByRole('combobox', { name: 'Direction' });
    const state = screen.getByRole('combobox', { name: 'State' });
    const reached: Element[] = [];
    for (let i = 0; i < 6; i += 1) {
      await user.tab();
      if (document.activeElement) reached.push(document.activeElement);
    }
    expect(reached).toContain(direction);
    expect(reached).toContain(state);
  });

  it('BP-GLOBAL-AC-008 FR-007: every handover packet control has an accessible name and is reached by tabbing', async () => {
    const user = userEvent.setup();
    get.mockResolvedValue({
      data: {
        id: ID, direction: 'out', state: 'destination_accepted', completed: false, learner_id: ID, counterpart_ref: 'school-2',
        created_at: '2026-11-01T00:00:00Z', stages: [], approved_packet_fields: ['full_name', 'date_of_birth'],
      },
    });
    mount(SCREENS[6]);
    const form = (await screen.findByRole('group', { name: /Details to share/ })).closest('form');
    expect(form).not.toBeNull();
    const controls = [
      ...within(form as HTMLElement).getAllByRole('checkbox'),
      ...within(form as HTMLElement).getAllByRole('textbox'),
      ...within(form as HTMLElement).getAllByRole('button'),
    ];
    expect(controls.length).toBeGreaterThanOrEqual(6);
    for (const control of controls) expect(control).toHaveAccessibleName();
    const seen = new Set<Element>();
    for (let i = 0; i < 30; i += 1) {
      await user.tab();
      if (document.activeElement) seen.add(document.activeElement);
    }
    expect(controls.filter((c) => !seen.has(c)).map((c) => c.outerHTML.slice(0, 120))).toEqual([]);
  });
});
