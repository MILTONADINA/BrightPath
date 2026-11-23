/**
 * BP-ERROR-CONTRACT-001 ratchet (feature 25 "Alerts": an unregistered code
 * reaching a client must be zero). The number of ErrorCode values with no
 * registry entry is measured here and compared with
 * error-contract-unregistered.baseline.json in both directions: it may never
 * grow, and a change that registers more codes lowers the baseline with it.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ErrorCode } from './error-codes';
import { registryEntryFor } from './error-contract.registry';

const BASELINE = JSON.parse(
  readFileSync(
    join(__dirname, 'error-contract-unregistered.baseline.json'),
    'utf8',
  ),
) as { unregistered_error_codes: number };

const values = Object.values(ErrorCode) as string[];
const unregistered = values.filter((code) => registryEntryFor(code) === null);

describe('BP-ERROR-CONTRACT-001 unregistered-code ratchet', () => {
  it('the count of unregistered ErrorCode values never grows past the baseline', () => {
    expect(unregistered.length).toBeLessThanOrEqual(
      BASELINE.unregistered_error_codes,
    );
  });

  it('the baseline is not stale: registering codes lowers it in the same change', () => {
    expect(BASELINE.unregistered_error_codes).toBe(unregistered.length);
  });
});
