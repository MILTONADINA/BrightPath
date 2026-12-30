import {
  nfcSignalAdmissible,
  revokeCard,
} from './tertiary-attendance-nfc.helper';

describe('US-85.7 out-of-order batch from a revoked reader or shared card is quarantined', () => {
  const reader = {
    readerId: 'r1',
    tenantId: 't1',
    schoolId: 'o1',
    registered: true,
    attested: true,
    revoked: false,
    lastSequence: 0,
  };
  const card = {
    cardUid: 'k1',
    principalId: 'l1',
    revoked: false,
    shared: false,
  };
  const signals = [3, 1, 2].map((sequence) => ({
    sequence,
    cardUid: 'k1',
    claimedPrincipalId: 'l1',
    sessionId: 's1',
    challengeId: `c${sequence}`,
  }));
  const batch = {
    readerId: 'r1',
    tenantId: 't1',
    schoolId: 'o1',
    sessionId: 's1',
    tamperEvident: false,
    signals,
  };

  it('a revoked reader quarantines every signal and commits no mark', () => {
    const v = nfcSignalAdmissible(
      batch,
      { ...reader, revoked: true },
      {
        cards: { k1: card },
        enrolledPrincipalIds: ['l1'],
        usedChallengeIds: [],
      },
    );
    expect(
      v.signals.every(
        (s) =>
          s.outcome === 'quarantined' && !s.commitsMark && s.evidenceRetained,
      ),
    ).toBe(true);
  });

  it('a shared card is quarantined and the revoke path is explicit', () => {
    const shared = revokeCard(card, 'shared');
    expect(shared).toMatchObject({ revoked: true, shared: true });
    const v = nfcSignalAdmissible(batch, reader, {
      cards: { k1: { ...card, shared: true } },
      enrolledPrincipalIds: ['l1'],
      usedChallengeIds: [],
    });
    expect(
      v.signals.every(
        (s) => s.outcome === 'quarantined' && s.reason === 'card_shared',
      ),
    ).toBe(true);
  });

  it('an out-of-order batch is reconciled by device sequence, not arrival order', () => {
    const v = nfcSignalAdmissible(batch, reader, {
      cards: { k1: card },
      enrolledPrincipalIds: ['l1'],
      usedChallengeIds: [],
    });
    expect(v.signals.map((s) => s.sequence)).toEqual([1, 2, 3]);
    expect(v.signals.every((s) => s.commitsMark === false)).toBe(true);
  });
});
