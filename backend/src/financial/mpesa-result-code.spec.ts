import {
  classifyMpesaResultCode,
  TERMINAL_FAILURE_CODES,
} from './mpesa-result-code';

// R18-08: the user-facing M-Pesa status poll must NOT collapse every non-zero
// Daraja ResultCode to a terminal 'failed'. Only a definitively-terminal code
// may flip out of 'pending'; an ambiguous/still-processing code stays
// 'pending' so the authoritative async webhook can still credit the payment.
describe('classifyMpesaResultCode', () => {
  it("maps ResultCode '0' to completed", () => {
    expect(classifyMpesaResultCode('0')).toBe('completed');
    expect(classifyMpesaResultCode(0)).toBe('completed');
  });

  it.each(['1', '1032', '1037', '2001'])(
    'maps terminal failure code %s to failed',
    (code) => {
      expect(classifyMpesaResultCode(code)).toBe('failed');
      expect(classifyMpesaResultCode(Number(code))).toBe('failed');
    },
  );

  it.each(['1001', '500', '9999', '17', 'SFC_IC_0001'])(
    'leaves ambiguous / unknown code %s pending (reconcilable)',
    (code) => {
      expect(classifyMpesaResultCode(code)).toBe('pending');
    },
  );

  it('treats a null/undefined code as pending (not terminal)', () => {
    expect(classifyMpesaResultCode(null)).toBe('pending');
    expect(classifyMpesaResultCode(undefined)).toBe('pending');
  });

  it('exposes exactly the four definitively-terminal codes', () => {
    expect([...TERMINAL_FAILURE_CODES].sort()).toEqual([
      '1',
      '1032',
      '1037',
      '2001',
    ]);
  });
});
