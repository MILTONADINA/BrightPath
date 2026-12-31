import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import CorrectionsPage from '@/pages/finance/adjustments/CorrectionsPage';
import { settlement } from '@/tests/features/feature-18/fr-007-fixtures';
import { expectGuardedReplacement } from '@/tests/components/unsaved-input/in-place-replacement';

import {
  WithQueries,
  chooseSource,
  listedSources,
  sourceField,
} from '@/tests/support/correction-source';

const api = vi.hoisted(() => ({ getSettlement: vi.fn(), getLedgerReport: vi.fn() }));
vi.mock('@/lib/api/financial/finance-adjustments/client', () => api);
const NEXT = 'abcdef12-1234-4567-89ab-123456789abc';
const load = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Load source' }));
};

describe('G5.8 correction source replacement sweep', () => {
  beforeEach(() => {
    api.getLedgerReport
      .mockReset()
      .mockResolvedValue({ ok: true, value: listedSources(settlement.id, NEXT) });
    api.getSettlement
      .mockReset()
      .mockResolvedValueOnce({ ok: true, value: settlement })
      .mockResolvedValue({ ok: true, value: { ...settlement, id: NEXT } });
  });
  it('warns before replacing the source of an unsaved correction', async () => {
    await expectGuardedReplacement({
      page: (
        <WithQueries>
          <CorrectionsPage />
        </WithQueries>
      ),
      prepare: async () => {
        await chooseSource(settlement.id);
        load();
        await screen.findByText('Step 2: Prepare the correction');
      },
      dirty: () => {
        fireEvent.change(screen.getByLabelText(/^Reason/), {
          target: { value: 'Keep correction details' },
        });
        fireEvent.change(sourceField(), { target: { value: NEXT } });
      },
      replace: load,
      retained: () => {
        expect(screen.getByLabelText(/^Reason/)).toHaveValue('Keep correction details');
        expect(api.getSettlement).toHaveBeenCalledTimes(1);
      },
      discarded: () => {
        expect(screen.getByText(NEXT, { selector: 'dd' })).toBeInTheDocument();
        expect(api.getSettlement).toHaveBeenCalledTimes(2);
      },
    });
  });
});
