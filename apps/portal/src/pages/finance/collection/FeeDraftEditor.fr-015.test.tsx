/**
 * FR-015 (BP-FEE-POLICY-DRAFT-001): the draft editor sends exactly the
 * declared CreateFeePolicyDto / UpdateFeePolicyDto fields. A create carries
 * `name` and `academic_year_id` with the draft columns; an edit carries the
 * draft columns and the row revision as `expected_revision`, never the year,
 * school or tenant. Cohort and due-rule pairing follow the server's shape
 * assertions. No intent id appears in these bodies (the pipe forbids it).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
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

const row = {
  id: 'd1',
  tenant_id: 't1',
  policy_id: 'd1',
  status: 'draft' as const,
  revision: 3,
  version_no: null,
  organization_id: 'org-1',
  academic_year_id: '2026',
  name: 'Tuition',
  cohort_grade_level_id: null,
  cohort_all_grades: true,
  currency: 'KES',
  due_rule: 'day_of_month' as const,
  due_offset: 10,
  discount_precedence: ['sibling'],
  fee_structure_ids: [UUID],
  lines: [],
  created_by: 'u1',
  updated_by: 'u1',
  published_by: null,
  published_at: null,
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
};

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

describe('FR-015 fee draft editor request body', () => {
  it('sends the declared create fields and reports the returned row', async () => {
    api.createFeeDraft.mockResolvedValue({ ...row, revision: 1 });
    const onSaved = vi.fn();
    render(<FeeDraftEditor draft={null} onSaved={onSaved} onCancel={() => undefined} />, { wrapper: ChoiceProviders });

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

    expect(api.createFeeDraft).toHaveBeenCalledTimes(1);
    const [intent, body] = api.createFeeDraft.mock.calls[0];
    expect(intent).toMatch(/^[0-9a-f-]{36}$/);
    expect(body).toEqual({
      name: 'Tuition',
      organization_id: SCHOOL,
      academic_year_id: UUID,
      cohort_all_grades: true,
      currency: 'KES',
      due_rule: 'days_after_issue',
      due_offset: 14,
      discount_precedence: ['sibling', 'staff'],
      fee_structure_ids: [UUID, GRADE],
    });
    expect(onSaved).toHaveBeenCalledWith({ ...row, revision: 1 });
  });

  it('sends an edit without the fixed scope and with the row revision', async () => {
    api.updateFeeDraft.mockResolvedValue({ ...row, revision: 4 });
    const onSaved = vi.fn();
    render(<FeeDraftEditor draft={row} onSaved={onSaved} onCancel={() => undefined} />, { wrapper: ChoiceProviders });

    await userEvent.type(screen.getByLabelText(/Fee name/), ' 2026');
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));

    expect(api.updateFeeDraft).toHaveBeenCalledTimes(1);
    const [intent, draftId, revision, body] = api.updateFeeDraft.mock.calls[0];
    expect(intent).toMatch(/^[0-9a-f-]{36}$/);
    expect(draftId).toBe('d1');
    expect(revision).toBe(3);
    expect(body).toEqual({
      name: 'Tuition 2026',
      cohort_all_grades: true,
      cohort_grade_level_id: null,
      currency: 'KES',
      due_rule: 'day_of_month',
      due_offset: 10,
      discount_precedence: ['sibling'],
      fee_structure_ids: [UUID],
    });
    expect(body).not.toHaveProperty('academic_year_id');
    expect(body).not.toHaveProperty('organization_id');
    expect(body).not.toHaveProperty('intent_id');
    expect(onSaved).toHaveBeenCalledWith({ ...row, revision: 4 });
  });

  it('sends exactly one cohort field when one grade level is chosen', async () => {
    api.createFeeDraft.mockResolvedValue(row);
    render(<FeeDraftEditor draft={null} onSaved={() => undefined} onCancel={() => undefined} />, { wrapper: ChoiceProviders });

    await userEvent.type(screen.getByLabelText(/Fee name/), 'Tuition');
    await pick(/^School/, 'North');
    await pick(/Academic year/, '2026');
    await userEvent.type(screen.getByLabelText(/Currency code \(3 letters\)/), 'KES');
    await choose(/Learner group/, 'One grade level');
    await pick(/Grade level/, 'Grade 4');
    await choose(/Due rule/, 'Day of the month (1-31)');
    await userEvent.type(screen.getByLabelText(/Due offset/), '5');
    await userEvent.type(screen.getByLabelText(/Discount order/), 'sibling');
    await pick(/Fee structures/, 'Tuition fee');
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));

    const body = api.createFeeDraft.mock.calls[0][1];
    expect(body).toMatchObject({ cohort_grade_level_id: GRADE });
    expect(body).not.toHaveProperty('cohort_all_grades');
  });

  it('refuses a due rule without its offset before any request', async () => {
    render(<FeeDraftEditor draft={row} onSaved={() => undefined} onCancel={() => undefined} />, { wrapper: ChoiceProviders });
    await userEvent.clear(screen.getByLabelText(/Due offset/));
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(screen.getByText('Set both a due rule and its offset.')).toBeInTheDocument();
    expect(api.updateFeeDraft).not.toHaveBeenCalled();
  });
});
