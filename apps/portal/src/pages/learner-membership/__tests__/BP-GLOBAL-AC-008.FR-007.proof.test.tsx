/**
 * BP-GLOBAL-AC-008 / FR-007 proof: the progression panel passes an automated WCAG 2.x A/AA
 * rule run in each state and every interactive control has an accessible name.
 */
import { render, screen } from '@testing-library/react';
import { axe } from 'jest-axe';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: (...a: unknown[]) => get(...a), post: vi.fn() } }));

import { LearnerProgressionPanel } from '../progression/LearnerProgressionPanel';

const LEARNER = '11111111-1111-4111-8111-111111111111';
const fail = (status: number, code: string | null, requestId?: string) => ({
  response: { status, data: code ? { error: { code } } : {}, headers: requestId ? { 'x-request-id': requestId } : {} },
});
const history = {
  data: {
    memberships: [{ id: 'm1', status: 'active', closed_reason: null, effective_from: '2026-01-10', effective_to: null, prior_membership_id: null, origin: null }],
    memberships_complete: true, decisions: [], next_cursor: null, complete: true, corrections: [], corrections_complete: true,
  },
};
const WCAG = { runOnly: { type: 'tag' as const, values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } };
// jest-axe ships no declarations (src/types/jest-axe.d.ts), so `axe` is
// untyped; describe the axe result shape these assertions read.
type AxeViolation = { id: string; nodes: unknown[] };
type AxeScan = { violations: AxeViolation[] };

function panel() {
  return render(
    <MemoryRouter initialEntries={[`/p/${LEARNER}`]}>
      <Routes><Route path="/p/:learnerId" element={<LearnerProgressionPanel />} /></Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  get.mockReset();
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
});
afterEach(() => vi.restoreAllMocks());

describe('BP-GLOBAL-AC-008 FR-007 accessible states', () => {
  it.each([
    ['empty', async () => get.mockResolvedValue(history), 'No decisions yet'],
    ['error', async () => get.mockRejectedValue(fail(500, null, 'req-1')), 'Request ID: req-1'],
    ['denied', async () => get.mockRejectedValue(fail(403, 'PROGRESSION.CAPABILITY.NOT_GRANTED')), 'You do not have permission'],
  ])('BP-GLOBAL-AC-008 FR-007: the %s state has no WCAG A/AA violation', async (_state, arrange, text) => {
    await arrange();
    const { container } = panel();
    expect(await screen.findByText(new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))).toBeInTheDocument();
    const results: AxeScan = await axe(container, WCAG);
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });

  it('BP-GLOBAL-AC-008 FR-007: the offline state has no WCAG A/AA violation and states that nothing is queued', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const { container } = panel();
    expect((await screen.findAllByText(/Nothing is queued or saved on this device/)).length).toBeGreaterThan(0);
    const results: AxeScan = await axe(container, WCAG);
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });

  it('BP-GLOBAL-AC-008 FR-007: every button, radio and text field in the ready panel has an accessible name', async () => {
    get.mockResolvedValue(history);
    panel();
    await screen.findByText('No decisions yet');
    const controls = [...screen.queryAllByRole('button'), ...screen.queryAllByRole('radio'), ...screen.queryAllByRole('textbox'), ...screen.queryAllByRole('combobox')];
    expect(controls.length).toBeGreaterThanOrEqual(3);
    for (const control of controls) {
      const name = control.getAttribute('aria-label') ?? control.textContent ?? '';
      const labelled = control.getAttribute('aria-labelledby') !== null || (control as HTMLInputElement).labels?.length;
      expect({ role: control.getAttribute('role') ?? control.tagName, named: name.trim().length > 0 || Boolean(labelled) }).toEqual({
        role: control.getAttribute('role') ?? control.tagName,
        named: true,
      });
    }
  });
});
