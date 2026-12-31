import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { RecordReplacement, replaceableBy } from '@/pages/finance/FeeReplacement';
import type { FeeStructure } from '@/hooks/useFees';

const save = vi.hoisted(() => vi.fn().mockResolvedValue({}));
vi.mock('@/hooks/useFees', () => ({
  useUpdateFeeStructure: () => ({ mutateAsync: save, isPending: false }),
}));

const fee = (id: string, more: Partial<FeeStructure> = {}) =>
  ({ id, name: `Fee ${id}`, amount: '50.00', category: 'tuition', academic_year_id: 'y1', organization_id: 's1', ...more }) as FeeStructure;

describe('FR-019.a recording a fee replacement', () => {
  it('offers only fees of the same year, category and school', () => {
    const all = [
      fee('new'),
      fee('old'),
      fee('wide', { organization_id: null }),
      fee('other-school', { organization_id: 's2' }),
      fee('other-year', { academic_year_id: 'y2' }),
      fee('other-kind', { category: 'boarding' }),
    ];
    expect(replaceableBy(all[0], all).map((row) => row.id)).toEqual(['old', 'wide']);
  });

  it('sends the chosen fee as replaces_fee_structure_id', async () => {
    const all = [fee('new'), fee('old')];
    render(<RecordReplacement fee={all[0]} all={all} />);
    fireEvent.click(screen.getByRole('button', { name: 'Replaces: Fee new' }));
    fireEvent.change(screen.getByLabelText('This fee replaces…'), { target: { value: 'old' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record replacement' }));
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith({ id: 'new', data: { replaces_fee_structure_id: 'old' } }),
    );
  });
});
