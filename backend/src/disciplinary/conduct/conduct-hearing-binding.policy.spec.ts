import { ConductGateError } from './conduct-errors';
import {
  assertHearingBinding,
  assertHearingReceiptShape,
  type HearingReceiptFact,
} from './conduct-hearing-binding.policy';

/** Returns the ConductGateError code thrown by fn, or undefined if none. */
function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    return error instanceof ConductGateError ? error.code : undefined;
  }
  return undefined;
}

const HEARING_DATE = '2026-11-20';

const evidenced: HearingReceiptFact[] = [
  {
    receiptKind: 'notice_delivered',
    partyRole: null,
    accessible: true,
    deliveredOn: '2026-11-12',
  },
  {
    receiptKind: 'participant_present',
    partyRole: 'learner',
    accessible: false,
    deliveredOn: null,
  },
  {
    receiptKind: 'participant_present',
    partyRole: 'advocate',
    accessible: false,
    deliveredOn: null,
  },
];

/**
 * FR-006 — a hearing binds its exact local interval, actual notice and
 * participation receipts before a finding. US-60.4 — absence is not waiver.
 */
describe('FR-006 hearing binding before finalization', () => {
  it('finalizes a hearing whose receipts bind notice, participation and the local date', () => {
    expect(codeOf(() => assertHearingBinding(HEARING_DATE, evidenced))).toBe(
      undefined,
    );
  });

  it('refuses finalization without any notice receipt', () => {
    expect(
      codeOf(() =>
        assertHearingBinding(
          HEARING_DATE,
          evidenced.filter((f) => f.receiptKind !== 'notice_delivered'),
        ),
      ),
    ).toBe('NOTICE_MISSING');
  });

  it('refuses notice that was not accessible', () => {
    const inaccessible = evidenced.map((f) =>
      f.receiptKind === 'notice_delivered' ? { ...f, accessible: false } : f,
    );
    expect(codeOf(() => assertHearingBinding(HEARING_DATE, inaccessible))).toBe(
      'NOTICE_MISSING',
    );
  });

  it('does not count notice delivered after the hearing local date', () => {
    const late = evidenced.map((f) =>
      f.receiptKind === 'notice_delivered'
        ? { ...f, deliveredOn: '2026-11-21' }
        : f,
    );
    expect(codeOf(() => assertHearingBinding(HEARING_DATE, late))).toBe(
      'NOTICE_MISSING',
    );
  });

  it('never infers learner absence as waiver: silence is refused, a recorded absence after notice is not', () => {
    const silent = evidenced.filter(
      (f) =>
        !(f.receiptKind === 'participant_present' && f.partyRole === 'learner'),
    );
    expect(codeOf(() => assertHearingBinding(HEARING_DATE, silent))).toBe(
      'NOTICE_MISSING',
    );
    const recordedAbsence = silent.concat({
      receiptKind: 'absence_recorded',
      partyRole: 'learner',
      accessible: false,
      deliveredOn: null,
    });
    expect(
      codeOf(() => assertHearingBinding(HEARING_DATE, recordedAbsence)),
    ).toBe(undefined);
  });

  it('refuses when the advocate is not recorded present (guardian presence does not replace it)', () => {
    const guardianOnly = evidenced
      .filter((f) => !(f.partyRole === 'advocate'))
      .concat({
        receiptKind: 'participant_present',
        partyRole: 'guardian',
        accessible: false,
        deliveredOn: null,
      });
    expect(codeOf(() => assertHearingBinding(HEARING_DATE, guardianOnly))).toBe(
      'ADVOCATE_UNAVAILABLE',
    );
  });

  it('refuses when a required accommodation is not provided', () => {
    const required = evidenced.concat({
      receiptKind: 'accommodation_required',
      partyRole: null,
      accessible: false,
      deliveredOn: null,
    });
    expect(codeOf(() => assertHearingBinding(HEARING_DATE, required))).toBe(
      'ACCOMMODATION_MISSING',
    );
    expect(
      codeOf(() =>
        assertHearingBinding(
          HEARING_DATE,
          required.concat({
            receiptKind: 'accommodation_provided',
            partyRole: null,
            accessible: false,
            deliveredOn: null,
          }),
        ),
      ),
    ).toBe(undefined);
  });

  it('refuses a receipt that names a party on a notice or omits the party on presence', () => {
    expect(
      codeOf(() =>
        assertHearingReceiptShape({
          receiptKind: 'notice_delivered',
          partyRole: 'learner',
          deliveredOn: '2026-11-12',
        }),
      ),
    ).toBe('RECEIPT_INVALID');
    expect(
      codeOf(() =>
        assertHearingReceiptShape({
          receiptKind: 'absence_recorded',
          partyRole: null,
          deliveredOn: null,
        }),
      ),
    ).toBe('RECEIPT_INVALID');
  });

  it('refuses a notice receipt with no delivery day', () => {
    expect(
      codeOf(() =>
        assertHearingReceiptShape({
          receiptKind: 'notice_delivered',
          partyRole: null,
          deliveredOn: null,
        }),
      ),
    ).toBe('RECEIPT_INVALID');
  });
});
