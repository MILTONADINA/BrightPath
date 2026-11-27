import { readFileSync } from 'fs';
import * as path from 'path';
import { explicitLinkFlags } from './guardian-import.helper';

/**
 * LB-08-MATRIX-QUESTIONS (no consent inferred from can_pickup or other legacy
 * flags) and FR-018 (BP-PICKUP-LINK-001 / BP-EMERGENCY-CONTACT-LINK-001 are
 * separate authorities): a guardian import never grants emergency-contact or
 * pickup by default. Only an explicit boolean true on the import row writes
 * true; everything else writes false.
 */
describe('guardian import link flags (LB-08 / FR-018)', () => {
  const base = {
    email: 'guardian@example.test',
    first_name: 'Amina',
    last_name: 'Diallo',
    phone: '+254700000001',
    admission_number: 'ADM-001',
    relationship: 'mother',
  };

  it('a row that states nothing writes false for both flags', () => {
    expect(explicitLinkFlags(base)).toEqual({
      is_emergency_contact: false,
      can_pickup: false,
    });
  });

  it.each([
    [
      { is_emergency_contact: true },
      { is_emergency_contact: true, can_pickup: false },
    ],
    [{ can_pickup: true }, { is_emergency_contact: false, can_pickup: true }],
    [
      { is_emergency_contact: true, can_pickup: true },
      { is_emergency_contact: true, can_pickup: true },
    ],
  ])('an explicit boolean %p is written as stated', (flags, expected) => {
    expect(explicitLinkFlags({ ...base, ...flags })).toEqual(expected);
  });

  it.each([['yes'], ['true'], [1], [null], [undefined], [{}]])(
    'a non-boolean value %p never grants a flag',
    (value) => {
      expect(
        explicitLinkFlags({
          ...base,
          is_emergency_contact: value,
          can_pickup: value,
        }),
      ).toEqual({ is_emergency_contact: false, can_pickup: false });
    },
  );

  it('a null or absent row writes false', () => {
    expect(explicitLinkFlags(null)).toEqual({
      is_emergency_contact: false,
      can_pickup: false,
    });
    expect(explicitLinkFlags(undefined)).toEqual({
      is_emergency_contact: false,
      can_pickup: false,
    });
  });

  it('the import source no longer hard-codes either flag to true', () => {
    const text = readFileSync(
      path.resolve(__dirname, 'guardian-import.helper.ts'),
      'utf8',
    );
    expect(text).not.toMatch(/is_emergency_contact:\s*true/);
    expect(text).not.toMatch(/can_pickup:\s*true/);
    expect(text).toMatch(/\.\.\.explicitLinkFlags\(dto\)/);
  });
});
