import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  appealConflict,
  appealFileReplayOrConflict,
  appealResolveReplayOrConflict,
  reviewerConflicted,
  toAppealView,
} from './admissions-appeal-helper';

const row = {
  id: 'appeal-1',
  application_id: 'app-1',
  decision_id: 'dec-1',
  appeal_state: 'PENDING',
  resolution: null as string | null,
  resolved_at: null as Date | null,
  intent_id: 'idem-test-1',
  created_at: new Date('2026-01-01T00:00:00.000Z'),
  organization_id: 'org-1',
  filed_by: 'filer',
  filed_reason: 'because',
};

describe('admissions appeal helper', () => {
  it('returns the allowlisted view and the typed conflicts', () => {
    expect(toAppealView(row)).toEqual({
      id: 'appeal-1',
      application_id: 'app-1',
      decision_id: 'dec-1',
      appeal_state: 'PENDING',
      resolution: null,
      resolved_at: null,
      intent_id: 'idem-test-1',
      created_at: row.created_at,
    });
    expect(appealConflict('busy').code).toBe(
      ErrorCode.ADMISSIONS_APPEAL_STATE_CONFLICT,
    );
    expect(reviewerConflicted().code).toBe(
      ErrorCode.ADMISSIONS_APPEAL_REVIEWER_CONFLICTED,
    );
  });

  it('replays a filing only when decision, school and reason match', () => {
    const dto = {
      organization_id: 'org-1',
      reason: 'because',
      intent_id: 'idem-test-1',
    };
    expect(appealFileReplayOrConflict(row, 'dec-1', dto as never).id).toBe(
      'appeal-1',
    );
    expect(() =>
      appealFileReplayOrConflict(row, 'dec-2', dto as never),
    ).toThrow(DomainException);
    try {
      appealFileReplayOrConflict(row, 'dec-1', {
        ...dto,
        reason: 'other',
      } as never);
    } catch (error) {
      expect((error as DomainException).code).toBe(
        ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      );
    }
  });

  it('replays a resolution only for the same appeal and outcome', () => {
    const resolved = { ...row, resolution: 'UPHELD' };
    const dto = {
      organization_id: 'org-1',
      resolution: 'UPHELD',
      intent_id: 'idem-test-2',
    };
    expect(
      appealResolveReplayOrConflict(resolved, 'appeal-1', dto as never)
        .resolution,
    ).toBe('UPHELD');
    expect(() =>
      appealResolveReplayOrConflict(resolved, 'appeal-1', {
        ...dto,
        resolution: 'OVERTURNED',
      } as never),
    ).toThrow(DomainException);
  });
});
