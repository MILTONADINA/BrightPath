/**
 * PREFLIGHT G5.2 (checklist Gate 5: "'Saved' requires a server receipt;
 * local-only intent states its device-loss/RPO and revocation boundary") for
 * the fee-policy draft editor (BP-FEE-POLICY-DRAFT-001), the same three
 * assertions the attendance commit carries in
 * `tests/pages/attendance/g52-commit-receipt.test.tsx`:
 *
 * - no saved state before the server's 2xx receipt;
 * - a dropped network (no response) and a 5xx are "Not confirmed yet", never
 *   saved, and the retry reuses the same intent id;
 * - typed input is labelled as page-local, and a remount comes back empty.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const online = { value: true };
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

const api = vi.hoisted(() => ({
  createFeeDraft: vi.fn(),
  updateFeeDraft: vi.fn(),
}));
vi.mock('./collection-api', () => api);
const choices = vi.hoisted(() => ({ listFeeChoices: vi.fn() }));
vi.mock('./fee-choice-api', () => choices);

import { FeeDraftEditor } from './FeeDraftEditor';
import { ChoiceProviders } from '@/tests/support/fee-choice-providers';
import { choicePages, pick } from '@/tests/support/fee-choices';

const UUID = '3f1c9a2e-8b4d-4f6a-9c1e-2d5b7a8c0e11';
const GRADE = '6b2d7c11-4a3e-4c8f-9d10-58e2a9f4b6c3';
const SCHOOL = '5e1f0002-0000-4000-8000-000000000001';

const saved = {
  id: 'd1',
  tenant_id: 't1',
  policy_id: 'd1',
  status: 'draft',
  revision: 1,
  version_no: null,
  organization_id: 'org-1',
  academic_year_id: UUID,
  name: 'Tuition',
  cohort_grade_level_id: null,
  cohort_all_grades: true,
  currency: 'KES',
  due_rule: 'days_after_issue',
  due_offset: 14,
  discount_precedence: ['sibling', 'staff'],
  fee_structure_ids: [UUID, GRADE],
  lines: [],
  created_by: 'u1',
  updated_by: 'u1',
  published_by: null,
  published_at: null,
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
};

const networkDrop = () => Object.assign(new Error('Network Error'), { isAxiosError: true });
const serverError = () =>
  Object.assign(new Error('bad gateway'), {
    isAxiosError: true,
    response: { status: 502, data: { error: { code: 'UPSTREAM', message: 'bad gateway' } } },
  });

const SAVED_WORDING = /saved as revision/i;

beforeEach(() => {
  online.value = true;
  Object.values(api).forEach((fn) => fn.mockReset());
  choices.listFeeChoices.mockImplementation(
    choicePages({
      schools: [[SCHOOL, 'North']],
      'academic-years': [[UUID, '2026']],
      'grade-levels': [[GRADE, 'Grade 4']],
      'fee-structures': [
        [UUID, 'Tuition fee'],
        [GRADE, 'Lab fee'],
      ],
    }),
  );
});

/** MUI's select is a combobox without native options until it is opened. */
async function choose(field: RegExp, option: string) {
  await userEvent.click(screen.getByLabelText(field));
  await userEvent.click(await screen.findByRole('option', { name: option }));
}

async function fillAndSave() {
  await userEvent.type(screen.getByLabelText(/Fee name/), 'Tuition');
  await pick(/^School/, 'North');
  await pick(/Academic year/, '2026');
  await userEvent.type(screen.getByLabelText(/Currency code \(3 letters\)/), 'KES');
  await choose(/Due rule/, 'Days after the issue date (1-366)');
  await userEvent.type(screen.getByLabelText(/Due offset/), '14');
  await userEvent.type(screen.getByLabelText(/Discount order/), 'sibling, staff');
  await pick(/Fee structures/, 'Tuition fee');
    await pick(/Fee structures/, 'Lab fee');
  await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
}

describe('G5.2 fee-policy draft: saved only with a server receipt', () => {
  it('shows no saved state while the save awaits its 2xx, then the server receipt', async () => {
    let answer: (value: typeof saved) => void = () => undefined;
    api.createFeeDraft.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
    const onSaved = vi.fn();
    render(<FeeDraftEditor draft={null} onSaved={onSaved} onCancel={() => undefined} />, { wrapper: ChoiceProviders });
    await fillAndSave();

    expect(await screen.findByTestId('collection-pending')).toHaveTextContent('Waiting for the server to confirm. Nothing counts as done until it does.');
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(screen.queryByText(SAVED_WORDING)).toBeNull();
    expect(onSaved).not.toHaveBeenCalled();

    await act(async () => answer(saved));
    expect(onSaved).toHaveBeenCalledWith(saved);
    expect(screen.queryByTestId('collection-pending')).toBeNull();
  });

  it.each([
    ['a network drop (no response)', networkDrop],
    ['a 5xx answer', serverError],
  ])('leaves %s not confirmed, never saved, and retries the same intent', async (_name, failure) => {
    api.createFeeDraft.mockRejectedValueOnce(failure()).mockResolvedValueOnce(saved);
    const onSaved = vi.fn();
    render(<FeeDraftEditor draft={null} onSaved={onSaved} onCancel={() => undefined} />, { wrapper: ChoiceProviders });
    await fillAndSave();

    expect(await screen.findByText('Not confirmed yet')).toBeInTheDocument();
    expect(onSaved).not.toHaveBeenCalled();
    expect(screen.queryByText(SAVED_WORDING)).toBeNull();
    expect(screen.getByTestId('collection-unsaved-notice')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved));
    expect(api.createFeeDraft).toHaveBeenCalledTimes(2);
    expect(api.createFeeDraft.mock.calls[1][0]).toBe(api.createFeeDraft.mock.calls[0][0]);
  });

  it('says typed input is only on this page; a remount comes back without it', async () => {
    api.createFeeDraft.mockRejectedValueOnce(networkDrop());
    const first = render(<FeeDraftEditor draft={null} onSaved={vi.fn()} onCancel={() => undefined} />, { wrapper: ChoiceProviders });
    expect(screen.getByTestId('collection-unsaved-notice')).toHaveTextContent(
      'Not yet confirmed: what you typed here is only on this page. Closing or reloading this tab, or losing this device, loses it.',
    );
    await fillAndSave();
    await screen.findByText('Not confirmed yet');

    first.unmount(); // the tab reloads
    render(<FeeDraftEditor draft={null} onSaved={vi.fn()} onCancel={() => undefined} />, { wrapper: ChoiceProviders });
    expect(screen.getByLabelText(/Fee name/)).toHaveValue('');
    expect(screen.queryByText('Not confirmed yet')).toBeNull();
    expect(screen.queryByText(SAVED_WORDING)).toBeNull();
  });
});
