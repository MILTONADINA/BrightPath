import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RecordReplacement } from '@/pages/finance/FeeReplacement';
import { replaceableBy, type ReplaceableFee } from '@/pages/finance/collection/replacement-targets';
import { readFeeChoices } from '@/pages/finance/collection/fee-choices-api';
import { ReplacementRefusal } from '@/pages/finance/collection/ReplacementRefusal';
import type { FeeStructure } from '@/hooks/useFees';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ grantSchools: ['11111111-1111-4111-8111-111111111111'] }),
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const SCHOOL = '11111111-1111-4111-8111-111111111111';
const YEAR = id(1);
const row = (n: number, name: string, category = 'tuition') => ({
  id: id(n), name, category, academic_year_id: YEAR, grade_level_id: null, grade_name: null, is_active: true,
});
const page = (more: object) => ({
  data: {
    schools: [], academic_years: [], terms: [], grade_levels: [], fee_structures: [], fee_items: [],
    has_more: false, ...more,
  },
});

beforeEach(() => {
  api.post.mockReset().mockResolvedValue({ data: {} });
  api.get.mockReset().mockImplementation(async (url: string) => {
    if (url.includes('cursor=next')) return page({ fee_items: [row(4, 'Old item')] });
    return page({
      has_more: true,
      next_cursor: 'next',
      fee_structures: [row(2, 'New fee'), row(3, 'Old fee'), row(5, 'Bus', 'transport')],
    });
  });
});

describe('FR-019.a FR-019.b recording a fee replacement', () => {
  it('FR-019.c reads every page of the choices', async () => {
    const choices = await readFeeChoices('s', SCHOOL, YEAR);
    expect(choices.fee_items.map((fee) => fee.name)).toEqual(['Old item']);
    expect(choices.fee_structures).toHaveLength(3);
  });

  it('offers fees of the same category from both kinds, never itself', () => {
    const fee = (n: number, kind: ReplaceableFee['kind'], category: string): ReplaceableFee => ({
      kind, id: id(n), name: String(n), category, gradeName: null,
    });
    const all = [fee(2, 'structure', 'Tuition'), fee(3, 'structure', 'tuition'), fee(4, 'item', 'tuition '), fee(5, 'item', 'transport')];
    expect(replaceableBy({ id: id(2), category: 'tuition' }, all).map((other) => other.id)).toEqual([id(3), id(4)]);
  });

  it('records the chosen old fee with a reason', async () => {
    const fee = { id: id(2), name: 'New fee', category: 'tuition', academic_year_id: YEAR, organization_id: SCHOOL } as FeeStructure;
    render(<RecordReplacement fee={fee} />);
    fireEvent.click(screen.getByRole('button', { name: 'Replaces: New fee' }));
    const dialog = within(screen.getByRole('dialog'));
    await dialog.findByRole('option', { name: /Old item · fee item/ });
    fireEvent.change(dialog.getByLabelText('This fee replaces…'), { target: { value: `item:${id(4)}` } });
    fireEvent.change(dialog.getByRole('textbox', { name: 'Reason' }), { target: { value: 'New price' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Record replacement' }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        '/finance/fee-replacements',
        { fee_kind: 'structure', fee_id: id(2), replaces_fee_item_id: id(4), reason: 'New price' },
        expect.anything(),
      ),
    );
  });

  it('FR-019.d names the old and the new fee of a refused learner and opens the act', async () => {
    render(
      <ReplacementRefusal
        school={SCHOOL}
        year={YEAR}
        refusal={{
          item_id: id(9),
          new_fees: [{ kind: 'structure', id: id(2), name: 'New fee' }],
          old_fees: [{ kind: 'structure', id: id(3), name: 'Old fee' }],
        }}
      />,
    );
    expect(screen.getByText('Billed before: Old fee. New fee: New fee.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Record which fee it replaces' }));
    const dialog = within(screen.getByRole('dialog'));
    await dialog.findByRole('option', { name: /Old fee · fee structure/ });
    expect(dialog.getByLabelText('New fee')).toHaveValue(`structure:${id(2)}`);
    expect(dialog.getByLabelText('This fee replaces…')).toHaveValue(`structure:${id(3)}`);
  });
});
