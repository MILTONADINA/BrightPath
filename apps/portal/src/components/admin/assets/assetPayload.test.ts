import { describe, it, expect } from 'vitest';
import { toAssetPayload } from './assetPayload';
import type { AssetFormData } from './assetSchema';

const form: AssetFormData = {
  asset_name: 'Science lab projector',
  asset_code: 'AST-0412',
  asset_category_id: 'cat-av',
  description: '',
  serial_number: 'SN-99',
  manufacturer: '',
  model: undefined,
  purchase_date: '',
  purchase_price: '1500.5',
  supplier: '',
  location: 'Lab 2',
  condition: 'good',
  status: 'in_use',
};

describe('toAssetPayload', () => {
  it('drops emptied optional text so the backend skips it instead of rejecting an empty string', () => {
    const payload = toAssetPayload(form);
    // The request body is serialised as JSON; undefined keys vanish from the wire.
    const wire = JSON.parse(JSON.stringify(payload));
    expect(wire).not.toHaveProperty('description');
    expect(wire).not.toHaveProperty('manufacturer');
    expect(wire).not.toHaveProperty('purchase_date');
    expect(wire).not.toHaveProperty('supplier');
    expect(payload.serial_number).toBe('SN-99');
    expect(payload.location).toBe('Lab 2');
  });

  it('passes the required fields and the exact purchase price string through unchanged', () => {
    const payload = toAssetPayload(form);
    expect(payload).toMatchObject({
      asset_name: 'Science lab projector',
      asset_code: 'AST-0412',
      asset_category_id: 'cat-av',
      purchase_price: '1500.5',
      condition: 'good',
      status: 'in_use',
    });
  });
});
