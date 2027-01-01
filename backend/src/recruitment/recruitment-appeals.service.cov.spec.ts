import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { RecruitmentAppealsService } from './recruitment-appeals.service';
import {
  intentDigest,
  type RequisitionActor,
} from './recruitment-requisition-model.helper';

// The live grant read under the school lock and the evidence row are proved
// through the routes (recruitment-write-authority and whole-way specs).
jest.mock('./recruitment-live-grant.helper', () => ({
  ...jest.requireActual<object>('./recruitment-live-grant.helper'),
  assertRecruitmentGrantNow: jest.fn(() => Promise.resolve()),
  recruitmentGrantHeldNow: jest.fn(() => Promise.resolve(true)),
}));

const actor: RequisitionActor = {
  tenantId: 'tenant-1',
  userId: 'user-1',
  scope: { tenantWide: true, organizationIds: [] },
};
const dto = {
  intent_id: 'idem-test-1',
  kind: 'appeal',
  statement: 'Please review the evidence again',
};
const p2002 = Object.assign(new Error('unique'), { code: 'P2002' });

describe('RecruitmentAppealsService unique race', () => {
  it('rethrows when the winner row is absent', async () => {
    const service = new RecruitmentAppealsService(
      {
        $transaction: jest
          .fn()
          .mockRejectedValueOnce(p2002)
          .mockImplementation(function (
            this: unknown,
            work: (tx: unknown) => unknown,
          ) {
            return work(this);
          }),
        recruitment_appeals: { findFirst: jest.fn().mockResolvedValue(null) },
      } as never,
      { logAwait: jest.fn() } as never,
    );
    await expect(service.record(actor, 'dec-1', dto as never)).rejects.toBe(
      p2002,
    );
  });

  it('projects the appeal the winning intent recorded', async () => {
    const digest = intentDigest('appeal.record', 'dec-1', {
      kind: dto.kind,
      statement: dto.statement,
    });
    const recorded = new Date('2026-11-10T12:00:00.000Z');
    const service = new RecruitmentAppealsService(
      {
        $transaction: jest
          .fn()
          .mockRejectedValueOnce(p2002)
          .mockImplementation(function (
            this: unknown,
            work: (tx: unknown) => unknown,
          ) {
            return work(this);
          }),
        recruitment_appeals: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'apl-1',
            recorded_by_user_id: actor.userId,
            decision_id: 'dec-1',
            application_id: 'app-1',
            kind: dto.kind,
            statement: dto.statement,
            original_evidence_digest: 'ev-1',
            original_outcome: 'reject',
            digest,
            recorded_at: recorded,
          }),
        },
      } as never,
      { logAwait: jest.fn() } as never,
    );
    const out = await service.record(actor, 'dec-1', dto as never);
    expect(out.id).toBe('apl-1');
    expect(out.decision_id).toBe('dec-1');
    expect(out.original_retained).toBe(true);
    expect((out as { recorded_at: string }).recorded_at).toBe(
      recorded.toISOString(),
    );
  });

  it('refuses a winner that belongs to a different decision', async () => {
    const service = new RecruitmentAppealsService(
      {
        $transaction: jest
          .fn()
          .mockRejectedValueOnce(p2002)
          .mockImplementation(function (
            this: unknown,
            work: (tx: unknown) => unknown,
          ) {
            return work(this);
          }),
        recruitment_appeals: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'apl-1',
            decision_id: 'other',
            digest: 'nope',
            recorded_at: new Date(),
          }),
        },
      } as never,
      { logAwait: jest.fn() } as never,
    );
    const error = await service
      .record(actor, 'dec-1', dto as never)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.RECRUITMENT_INTENT_CONFLICT,
    );
  });
});
