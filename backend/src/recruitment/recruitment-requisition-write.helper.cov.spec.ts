import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { RECRUITMENT_REFUSAL } from './recruitment-policy.helper';
import {
  editDraftRow,
  markPublished,
  refusalException,
} from './recruitment-requisition-write.helper';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

const actor: RequisitionActor = {
  tenantId: 'tenant-1',
  userId: 'user-1',
  scope: { tenantWide: true, organizationIds: [] },
};

describe('requisition write refusals', () => {
  it('maps an unlisted refusal reason to OPERATION_NOT_PERMITTED', () => {
    const error = refusalException({
      ok: false,
      reason: RECRUITMENT_REFUSAL.INTENT_CONFLICT,
    });
    expect(error).toBeInstanceOf(DomainException);
    expect(error.code).toBe(ErrorCode.OPERATION_NOT_PERMITTED);
  });

  it('refuses an edit when the row is not a draft', async () => {
    const error = await editDraftRow(
      {} as never,
      actor,
      { status: 'published' } as never,
      1,
      {},
      null,
    ).catch((e: unknown) => e);
    expect((error as DomainException).code).toBe(
      ErrorCode.RECRUITMENT_REQUISITION_NOT_DRAFT,
    );
  });

  it('refuses publish when the reviewed revision did not move', async () => {
    const db = {
      recruitment_requisitions: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };
    const error = await markPublished(
      db as never,
      actor,
      { id: 'req-1', organization_id: 'org-1' } as never,
      2,
      1,
    ).catch((e: unknown) => e);
    expect((error as DomainException).code).toBe(
      ErrorCode.RECRUITMENT_REQUISITION_STALE_DRAFT,
    );
    expect(db.recruitment_requisitions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: 'tenant-1', revision: 2 }),
      }),
    );
  });
});
