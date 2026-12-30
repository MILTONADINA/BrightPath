import { ErrorCode } from '../common/errors/error-codes';
import {
  BatchRequest,
  CommittedBatch,
  PublicationVersion,
  batchPublicationOutcome,
  supersedePublication,
  visiblePublication,
} from './tertiary-attendance-batch.helper';

const req: BatchRequest = {
  idempotencyKey: 'k1',
  offeringId: 'o',
  periodId: 'p',
  timetableVersion: 4,
  payloadDigest: 'd1',
};
const committed: CommittedBatch = { ...req, batchId: 'b1' };

describe('FR-008 session-batch publication', () => {
  it('creates when new and the timetable version is current', () => {
    expect(batchPublicationOutcome(req, null, 4)).toEqual({
      kind: 'create',
      code: null,
    });
  });

  it('replays the original identity after response loss, even if the timetable has since changed', () => {
    expect(batchPublicationOutcome(req, committed, 5)).toEqual({
      kind: 'replay',
      code: null,
      batchId: 'b1',
    });
  });

  it('answers idempotency conflict for the same key with a different payload', () => {
    const r = batchPublicationOutcome(
      { ...req, payloadDigest: 'd2' },
      committed,
      4,
    );
    expect(r).toEqual({
      kind: 'idempotency_conflict',
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
  });

  it('returns an explicit version conflict when the timetable version changed', () => {
    expect(batchPublicationOutcome(req, null, 5)).toEqual({
      kind: 'version_conflict',
      code: ErrorCode.TERTIARY_ATTENDANCE_VERSION_CONFLICT,
    });
  });

  const v1: PublicationVersion = {
    batchId: 'b1',
    version: 1,
    status: 'published',
    deliveryByRecipient: { r1: 'delivered' },
  };
  const v2: PublicationVersion = {
    batchId: 'b2',
    version: 2,
    status: 'published',
    deliveryByRecipient: { r1: 'pending' },
  };

  it('failed supersession preserves the live version', () => {
    const after = supersedePublication([v1], v2, false);
    expect(after).toEqual([v1]);
    expect(visiblePublication(after)?.batchId).toBe('b1');
  });

  it('successful replacement retains the prior publication and its delivery states; only current is visible', () => {
    const after = supersedePublication([v1], v2, true);
    expect(after).toHaveLength(2);
    expect(after[0]).toMatchObject({
      batchId: 'b1',
      status: 'superseded',
      deliveryByRecipient: { r1: 'delivered' },
    });
    expect(visiblePublication(after)?.batchId).toBe('b2');
  });

  it('shows nothing when no version is published', () => {
    expect(visiblePublication([])).toBeNull();
  });
});
