import { ErrorCode } from '../../common/errors/error-codes';
import {
  assertSameHandover,
  decideAcknowledgement,
  decideTransition,
} from './asj-handover.helper';

const now = new Date('2026-06-01T00:00:00.000Z');

describe('handover helper uncovered branches', () => {
  it('rejects an acknowledgement when the handover is neither open nor expired', () => {
    expect(() =>
      decideAcknowledgement(
        {
          recipient_id: 'actor',
          state: 'CONFLICT',
          expires_at: new Date('2026-07-01T00:00:00.000Z'),
        },
        'actor',
        now,
      ),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.ASSET_HANDOVER_CONFLICT }),
    );
  });

  it('rejects a handover id reused for a different reservation', () => {
    expect(() => assertSameHandover({ reservation_id: 'r1' }, 'r2')).toThrow(
      expect.objectContaining({ code: ErrorCode.ASSET_HANDOVER_CONFLICT }),
    );
  });

  it('rejects a transition when there is no acknowledged assignment', () => {
    expect(() =>
      decideTransition({
        kind: 'RETURN',
        baseCustodyVersion: 1,
        currentCustodyVersion: 1,
        reservationState: null,
      }),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.ASSET_TRANSITION_INVALID }),
    );
  });
});
