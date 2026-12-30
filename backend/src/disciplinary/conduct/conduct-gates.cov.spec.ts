jest.mock('./conduct-hearing-receipt.gate', () => ({
  ...jest.requireActual('./conduct-hearing-receipt.gate'),
  assertHearingReceiptsBind: jest.fn(),
}));
jest.mock('./conduct-allegation-finalize.gate', () => ({
  assertEveryAllegationDecided: jest.fn(),
}));
jest.mock('./conduct-rights.gate', () => ({
  ...jest.requireActual('./conduct-rights.gate'),
  assertConductRightsGovern: jest.fn(),
}));

import { HttpException, HttpStatus } from '@nestjs/common';
import { assertHearingReceiptsBind } from './conduct-hearing-receipt.gate';
import { assertEveryAllegationDecided } from './conduct-allegation-finalize.gate';
import { evaluateFinalizeGates } from './conduct-fair-process-read.helper';

const hearing = {
  id: 'h1',
  incidentId: 'inc',
  hearingDate: new Date('2026-01-01'),
  isFinal: false,
};

describe('evaluateFinalizeGates', () => {
  beforeEach(() => jest.clearAllMocks());

  it('refuses an already-finalized hearing without running any gate', async () => {
    await expect(
      evaluateFinalizeGates({} as any, 'tn', { ...hearing, isFinal: true }),
    ).resolves.toEqual({
      allowed: false,
      code: 'ALREADY_FINALIZED',
      reason: 'The hearing outcome has already been finalized',
    });
    expect(assertHearingReceiptsBind).not.toHaveBeenCalled();
  });

  it('allows a hearing whose gates all pass', async () => {
    await expect(
      evaluateFinalizeGates({} as any, 'tn', hearing),
    ).resolves.toEqual({ allowed: true, code: null, reason: null });
    expect(assertEveryAllegationDecided).toHaveBeenCalledWith(
      {},
      'tn',
      'h1',
      'inc',
    );
  });

  it('turns a 422 gate refusal into a read result using its code and message', async () => {
    (assertEveryAllegationDecided as jest.Mock).mockRejectedValueOnce(
      new HttpException(
        { code: 'ALLEGATION_UNDECIDED', message: 'Decide every allegation' },
        HttpStatus.UNPROCESSABLE_ENTITY,
      ),
    );
    await expect(
      evaluateFinalizeGates({} as any, 'tn', hearing),
    ).resolves.toEqual({
      allowed: false,
      code: 'ALLEGATION_UNDECIDED',
      reason: 'Decide every allegation',
    });
  });

  it('falls back to a generic refusal for a 422 with no structured body', async () => {
    (assertEveryAllegationDecided as jest.Mock).mockRejectedValueOnce(
      new HttpException('plain', HttpStatus.UNPROCESSABLE_ENTITY),
    );
    await expect(
      evaluateFinalizeGates({} as any, 'tn', hearing),
    ).resolves.toEqual({
      allowed: false,
      code: 'FINALIZE_REFUSED',
      reason: 'The hearing cannot be finalized yet',
    });
  });

  it('rethrows an HTTP error that is not a 422 and any non-HTTP error', async () => {
    const forbidden = new HttpException('no', HttpStatus.FORBIDDEN);
    (assertEveryAllegationDecided as jest.Mock).mockRejectedValueOnce(
      forbidden,
    );
    await expect(evaluateFinalizeGates({} as any, 'tn', hearing)).rejects.toBe(
      forbidden,
    );
    const boom = new Error('db down');
    (assertHearingReceiptsBind as jest.Mock).mockRejectedValueOnce(boom);
    await expect(evaluateFinalizeGates({} as any, 'tn', hearing)).rejects.toBe(
      boom,
    );
  });
});
