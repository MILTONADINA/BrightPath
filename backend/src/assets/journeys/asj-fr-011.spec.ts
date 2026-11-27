import { ErrorCode } from '../../common/errors/error-codes';
import {
  CLASS_ACTIVATION_INPUTS,
  assertClassActivatedFor,
  missingActivationInputs,
  scanIdentityHint,
} from './asj-class-activation.helper';

const full = {
  device_network: 'lan',
  part_lead_time_days: 5,
  maintenance_lead_time_days: 10,
  power_environment: 'grid+solar',
  scanner_available: true,
  local_unit: 'pc',
  local_currency: 'KES',
  procurement_accounting_ref: 'policy-1',
  specialist_safety_ref: 'none-required',
};

describe('FR-011 class activation needs real operating inputs; a scan is only a hint', () => {
  it('lists every missing input when none were supplied', () => {
    expect(missingActivationInputs(null)).toEqual([...CLASS_ACTIVATION_INPUTS]);
  });

  it('treats blank strings as missing, never defaulted', () => {
    expect(
      missingActivationInputs({ ...full, power_environment: ' ' }),
    ).toEqual(['power_environment']);
  });

  it('blocks a dependent operation while inputs are missing', () => {
    expect(() =>
      assertClassActivatedFor({ ...full, local_currency: null }, 'assignment'),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.ASSET_CLASS_INPUTS_MISSING }),
    );
    expect(() => assertClassActivatedFor(full, 'assignment')).not.toThrow();
  });

  it('blocks scanning for a class without a scanner (O-58-3)', () => {
    expect(() =>
      assertClassActivatedFor({ ...full, scanner_available: false }, 'scan'),
    ).toThrow();
  });

  it('records a scan as an identity hint with no custody effect', () => {
    const hint = scanIdentityHint({
      barcode: ' BC-1 ',
      scannedAt: new Date(),
      locationVerified: false,
    });
    expect(hint).toMatchObject({ identityHint: 'BC-1', custodyEffect: 'NONE' });
    expect(hint).not.toHaveProperty('location');
    expect(hint).not.toHaveProperty('holder');
  });
});
