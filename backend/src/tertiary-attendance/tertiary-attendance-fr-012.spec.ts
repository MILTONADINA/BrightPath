import { ErrorCode } from '../common/errors/error-codes';
import {
  NfcBatch,
  NfcContext,
  NfcReader,
  nfcSignalAdmissible,
  revokeCard,
} from './tertiary-attendance-nfc.helper';

const reader: NfcReader = {
  readerId: 'r1',
  tenantId: 't1',
  schoolId: 'o1',
  registered: true,
  attested: true,
  revoked: false,
  lastSequence: 4,
};
const ctx: NfcContext = {
  cards: {
    k1: { cardUid: 'k1', principalId: 'l1', revoked: false, shared: false },
    k2: { cardUid: 'k2', principalId: 'l2', revoked: false, shared: false },
  },
  enrolledPrincipalIds: ['l1', 'l2'],
  usedChallengeIds: [],
};
const sig = (
  sequence: number,
  cardUid = 'k1',
  claimedPrincipalId = 'l1',
  challengeId = `ch${sequence}`,
) => ({ sequence, cardUid, claimedPrincipalId, sessionId: 's1', challengeId });
const batch = (
  signals: NfcBatch['signals'],
  extra: Partial<NfcBatch> = {},
): NfcBatch => ({
  readerId: 'r1',
  tenantId: 't1',
  schoolId: 'o1',
  sessionId: 's1',
  tamperEvident: false,
  signals,
  ...extra,
});

describe('FR-012 NFC reader and card signals are attested, ordered and never a mark', () => {
  it('a clean in-sequence batch enters review and commits no mark', () => {
    const v = nfcSignalAdmissible(
      batch([sig(6, 'k2', 'l2'), sig(5)]),
      reader,
      ctx,
    );
    expect(v.code).toBeNull();
    expect(v.signals.map((s) => [s.sequence, s.outcome])).toEqual([
      [5, 'review'],
      [6, 'review'],
    ]);
    expect(
      v.signals.every((s) => s.commitsMark === false && s.evidenceRetained),
    ).toBe(true);
  });

  it.each([
    [
      'attestation removed',
      { ...reader, attested: false },
      {},
      'attestation_removed',
    ],
    ['revoked reader', { ...reader, revoked: true }, {}, 'reader_revoked'],
    ['tamper evidence', reader, { tamperEvident: true }, 'tamper_evidence'],
  ])('%s quarantines the whole batch', (_n, r, extra, reason) => {
    const v = nfcSignalAdmissible(batch([sig(5)], extra), r as NfcReader, ctx);
    expect(v.code).toBe(ErrorCode.TERTIARY_ATTENDANCE_NFC_REJECTED);
    expect(v.signals[0]).toMatchObject({ outcome: 'quarantined', reason });
  });

  it('rejects an unregistered or cross-scope reader', () => {
    expect(
      nfcSignalAdmissible(batch([sig(5)]), null, ctx).signals[0].outcome,
    ).toBe('rejected');
    expect(
      nfcSignalAdmissible(batch([sig(5)], { tenantId: 't2' }), reader, ctx)
        .signals[0].reason,
    ).toBe('scope_mismatch');
  });

  it('repeated sequence, forged linkage and same-session challenge reuse commit nothing', () => {
    const v = nfcSignalAdmissible(
      batch([
        sig(5),
        sig(5),
        sig(6, 'k1', 'l2'),
        sig(7, 'k2', 'l2', 'ch5'),
        sig(3),
      ]),
      reader,
      ctx,
    );
    const by = (n: number) =>
      v.signals.filter((s) => s.sequence === n).map((s) => s.reason);
    expect(by(3)).toEqual(['sequence_repeated']);
    expect(by(5)).toEqual([null, 'sequence_repeated']);
    expect(by(6)).toEqual(['card_linkage_forged']);
    expect(by(7)).toEqual(['challenge_reused']);
  });

  it('a sequence gap quarantines the affected signals', () => {
    const v = nfcSignalAdmissible(
      batch([sig(5), sig(8, 'k2', 'l2')]),
      reader,
      ctx,
    );
    expect(v.signals[1]).toMatchObject({
      sequence: 8,
      outcome: 'quarantined',
      reason: 'sequence_gap',
    });
  });

  it('revoking a lost card makes its next signal quarantined', () => {
    const cards = { ...ctx.cards, k1: revokeCard(ctx.cards.k1, 'lost') };
    expect(
      nfcSignalAdmissible(batch([sig(5)]), reader, { ...ctx, cards }).signals[0]
        .reason,
    ).toBe('card_revoked');
  });
});
