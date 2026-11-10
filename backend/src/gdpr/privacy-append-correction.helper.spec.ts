import {
  ConflictException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  appendCorrection,
  VersionedFact,
} from './privacy-append-correction.helper';

// FR-011 / BP-PRIVACY-RIGHTS-001 / BLUEPRINT 17.12: corrections append, never overwrite.
describe('FR-011: append-only correction of immutable history', () => {
  const base: VersionedFact<{ amount: string }>[] = [
    {
      id: 'pay-1',
      version: 1,
      priorVersionId: null,
      payload: { amount: '100.00' },
      reason: null,
    },
  ];

  it('FR-011: a correction appends a linked fact and leaves the original fact unchanged', () => {
    const before = JSON.stringify(base);
    const originalFact = base[0];
    const next = appendCorrection(base, {
      id: 'pay-1-c1',
      payload: { amount: '90.00' },
      reason: 'Keyed wrongly',
    });

    expect(JSON.stringify(base)).toBe(before);
    expect(next[0]).toBe(originalFact);
    expect(next).toHaveLength(2);
    expect(next[1]).toMatchObject({
      id: 'pay-1-c1',
      version: 2,
      priorVersionId: 'pay-1',
      reason: 'Keyed wrongly',
    });
    expect(Object.isFrozen(next)).toBe(true);
    expect(Object.isFrozen(next[1])).toBe(true);
  });

  it('FR-011: a correction without a reason is refused and nothing is appended', () => {
    expect(() =>
      appendCorrection(base, {
        id: 'x',
        payload: { amount: '1.00' },
        reason: '   ',
      }),
    ).toThrow(UnprocessableEntityException);
    expect(base).toHaveLength(1);
  });

  it('FR-011: a replayed correction id is refused with a conflict, never a second fact', () => {
    const once = appendCorrection(base, {
      id: 'c-1',
      payload: { amount: '90.00' },
      reason: 'fix',
    });
    expect(() =>
      appendCorrection(once, {
        id: 'c-1',
        payload: { amount: '80.00' },
        reason: 'fix',
      }),
    ).toThrow(ConflictException);
    expect(once).toHaveLength(2);
  });

  it('FR-011: nothing to correct is refused', () => {
    expect(() =>
      appendCorrection([], {
        id: 'c-0',
        payload: { amount: '1.00' },
        reason: 'fix',
      }),
    ).toThrow(NotFoundException);
  });
});
