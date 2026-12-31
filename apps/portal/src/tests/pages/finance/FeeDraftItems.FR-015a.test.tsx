import { describe, expect, it } from 'vitest';
import {
  initialFeeDraftForm,
  toCreateInput,
  toUpdateInput,
  validateFeeDraftForm,
} from '@/pages/finance/collection/fee-policy-form';

const item = '55555555-5555-4555-8555-555555555555';
const form = { ...initialFeeDraftForm(null), fee_item_ids: [item] };

describe('FR-015.a a draft can hold fee items', () => {
  it('saves them, needs no fee structure beside them, and says when the last is removed', () => {
    expect(toCreateInput(form).fee_item_ids).toEqual([item]);
    expect(validateFeeDraftForm(form, { creating: false }).fee_structure_ids).toBeUndefined();
    expect(toUpdateInput({ ...form, fee_item_ids: [] }, true).fee_item_ids).toEqual([]);
    expect(toCreateInput(initialFeeDraftForm(null))).not.toHaveProperty('fee_item_ids');
  });
});
