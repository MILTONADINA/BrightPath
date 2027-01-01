/**
 * b0101: no typed id is left on the fee draft and fee item forms. Every
 * reference is picked from a list of the chosen school, paged, and a change of
 * school drops what was picked under the other one.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ChoiceProviders } from '@/tests/support/fee-choice-providers';
import { pick } from '@/tests/support/fee-choices';

vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
const drafts = vi.hoisted(() => ({ createFeeDraft: vi.fn(), updateFeeDraft: vi.fn() }));
vi.mock('./collection-api', () => drafts);
const items = vi.hoisted(() => ({ createFeeItem: vi.fn(), supersedeFeeItem: vi.fn() }));
vi.mock('./fee-item-api', () => items);
const choices = vi.hoisted(() => ({ listFeeChoices: vi.fn() }));
vi.mock('./fee-choice-api', () => choices);

import { FeeDraftEditor } from './FeeDraftEditor';
import { FeeItemEditor } from './FeeItemEditor';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const NAMES: Record<string, string> = {
  'academic-years': 'Year',
  terms: 'Term',
  'grade-levels': 'Grade',
  'fee-structures': 'Structure',
};

beforeEach(() => {
  [...Object.values(drafts), ...Object.values(items)].forEach((fn) => fn.mockReset());
  choices.listFeeChoices.mockReset();
  choices.listFeeChoices.mockImplementation(
    async (list: string, scope: { organization_id?: string }, cursor: string | null) => {
      if (list === 'schools') {
        return {
          data: [
            { id: id(1), name: 'North' },
            { id: id(2), name: 'South' },
          ],
          next_cursor: null,
        };
      }
      const school = scope.organization_id === id(1) ? 'North' : 'South';
      const page = cursor ? 'later' : 'first';
      return {
        data: [{ id: id(cursor ? 20 : 10), name: `${school} ${NAMES[list]} ${page}` }],
        next_cursor: list === 'fee-structures' && !cursor ? 'next' : null,
      };
    }
  );
});

const noTypedIds = () => {
  for (const box of screen.queryAllByRole('textbox')) {
    expect(box).not.toHaveAccessibleName(/UUID|\bIDs?\b|school|year|grade level|structure|term/i);
  }
};

describe('b0101 fee draft: every reference is picked', () => {
  const open = () =>
    render(<FeeDraftEditor draft={null} onSaved={() => undefined} onCancel={() => undefined} />, {
      wrapper: ChoiceProviders,
    });

  it('sends the picked school, year and fee structures, across pages', async () => {
    drafts.createFeeDraft.mockResolvedValue({
      id: 'd1',
      academic_year_id: id(10),
      organization_id: id(1),
    });
    open();
    noTypedIds();
    await userEvent.type(screen.getByLabelText(/Fee name/), 'Tuition');
    await pick(/^School/, 'North');
    await pick(/Academic year/, 'North Year first');
    await pick(/Fee structures/, 'North Structure first');
    await userEvent.click(screen.getByRole('button', { name: 'Show more: Fee structures' }));
    await pick(/Fee structures/, 'North Structure later');
    await userEvent.type(screen.getByLabelText(/Currency code/), 'KES');
    await userEvent.type(screen.getByLabelText(/Discount order/), 'sibling');
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));

    expect(drafts.createFeeDraft.mock.calls[0][1]).toMatchObject({
      organization_id: id(1),
      academic_year_id: id(10),
      fee_structure_ids: [id(10), id(20)],
    });
  });

  it('drops what was picked when the school changes, and asks for the new school only', async () => {
    open();
    await pick(/^School/, 'North');
    await pick(/Academic year/, 'North Year first');
    await pick(/^School/, 'South');
    await userEvent.click(screen.getByRole('button', { name: 'Save draft' }));

    expect(drafts.createFeeDraft).not.toHaveBeenCalled();
    expect(screen.getByText('Choose the academic year.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('combobox', { name: /Academic year/ }));
    expect(await screen.findByRole('option', { name: 'South Year first' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'North Year first' })).toBeNull();
  });

  it('says a list that could not be read failed, not that it is empty', async () => {
    choices.listFeeChoices.mockRejectedValue(
      Object.assign(new Error('refused'), {
        isAxiosError: true,
        response: { status: 403, data: {} },
      })
    );
    open();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});

describe('b0101 fee item: every reference is picked', () => {
  it('sends the picked school, year, term and grade level', async () => {
    items.createFeeItem.mockResolvedValue({ id: 'fi-1' });
    render(<FeeItemEditor item={null} onSaved={() => undefined} onCancel={() => undefined} />, {
      wrapper: ChoiceProviders,
    });
    noTypedIds();
    await userEvent.type(screen.getByLabelText(/^Fee name/), 'Lab levy');
    await userEvent.type(screen.getByLabelText(/^Category/), 'levy');
    await userEvent.type(screen.getByLabelText(/^Amount/), '1500.00');
    await pick(/Due rule/, 'Day of the month (1-31)');
    await userEvent.type(screen.getByLabelText(/^Due offset/), '10');
    await userEvent.type(screen.getByLabelText(/^Currency code/), 'KES');
    await pick(/^School/, 'North');
    await pick(/Academic year/, 'North Year first');
    await pick(/^Term/, 'North Term first');
    await pick(/Grade level/, 'North Grade first');
    await userEvent.click(screen.getByRole('button', { name: 'Save fee item' }));

    expect(items.createFeeItem.mock.calls[0][1]).toMatchObject({
      organization_id: id(1),
      academic_year_id: id(10),
      term_id: id(10),
      cohort_grade_level_id: id(10),
    });
  });
});
