import { Prisma } from '@prisma/client';
import { RecruitmentRequisitionReadsService } from './recruitment-requisition-reads.service';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

const actor: RequisitionActor = {
  tenantId: 'tenant-1',
  userId: 'user-1',
  scope: { tenantWide: false, organizationIds: ['org-1'] },
};

function row(over: Record<string, unknown> = {}) {
  return {
    id: 'req-1',
    organization_id: 'org-1',
    requisition_key: 'key-1',
    version_no: 1,
    revision: 2,
    status: 'draft',
    purpose: null,
    essential_criteria: ['teach'],
    location: null,
    terms_ref: null,
    compensation_min: null,
    compensation_max: new Prisma.Decimal('10.00'),
    currency: null,
    reviewer_ids: null,
    conflict_declarations: [],
    outreach_channels: [],
    published_at: null,
    published_by_user_id: null,
    content: {},
    ...over,
  };
}

describe('RecruitmentRequisitionReadsService', () => {
  it('lists a school-scoped page and projects null money and dates', async () => {
    const findMany = jest.fn().mockResolvedValue([
      row(),
      row({
        id: 'req-2',
        published_at: new Date('2026-11-01T00:00:00.000Z'),
        compensation_min: new Prisma.Decimal('1'),
      }),
    ]);
    const service = new RecruitmentRequisitionReadsService({
      recruitment_requisitions: { findMany },
    } as never);
    const page = await service.list(actor, {
      limit: 1,
      status: 'draft',
      requisition_key: 'key-1',
      after: 'cursor-1',
    });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 'tenant-1',
          organization_id: { in: ['org-1'] },
          status: 'draft',
          requisition_key: 'key-1',
        },
        take: 2,
        cursor: { id: 'cursor-1' },
        skip: 1,
      }),
    );
    expect(page.has_more).toBe(true);
    expect(page.next_after).toBe('req-1');
    expect(page.data[0].compensation_min).toBeNull();
    expect(page.data[0].compensation_max).toBe('10');
    expect(page.data[0].published_at).toBeNull();
    expect(page.data[0].checklist_complete).toBe(false);
  });

  it('returns an empty page for a tenant-wide caller', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = new RecruitmentRequisitionReadsService({
      recruitment_requisitions: { findMany },
    } as never);
    const page = await service.list(
      { ...actor, scope: { tenantWide: true, organizationIds: [] } },
      {},
    );
    expect(page).toEqual({
      pagination: 'LIVE_KEYSET',
      data: [],
      has_more: false,
      next_after: null,
    });
    expect(findMany.mock.calls[0][0].where.organization_id).toBeUndefined();
  });
});
