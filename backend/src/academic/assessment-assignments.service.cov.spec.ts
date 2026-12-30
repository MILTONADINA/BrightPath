jest.mock('./assessment-assignments-read.helper', () => ({
  listMyAssignments: jest.fn().mockResolvedValue({ items: ['mine'] }),
  listAssignmentHolders: jest.fn().mockResolvedValue({ items: ['holders'] }),
}));
import {
  listAssignmentHolders,
  listMyAssignments,
} from './assessment-assignments-read.helper';
import { AssessmentAssignmentsService } from './assessment-assignments.service';

describe('assessment assignment reads', () => {
  const svc = new AssessmentAssignmentsService({ tag: 'prisma' } as never);
  const scope = { tenantWide: false, organizationIds: ['sch'] };
  const actor = { actorId: 'user-1' };

  it('lists the caller assignments through the read helper', async () => {
    const query = { organization_id: 'sch' };
    await expect(
      svc.mine(query as never, scope, 'tenant-1', actor as never),
    ).resolves.toEqual({ items: ['mine'] });
    expect(listMyAssignments).toHaveBeenCalledWith(
      { tag: 'prisma' },
      query,
      scope,
      'tenant-1',
      actor,
    );
  });

  it('lists holders through the read helper', async () => {
    const query = { organization_id: 'sch', definition_id: 'def' };
    await expect(
      svc.holders(query as never, scope, 'tenant-1', actor as never),
    ).resolves.toEqual({ items: ['holders'] });
    expect(listAssignmentHolders).toHaveBeenCalledWith(
      { tag: 'prisma' },
      query,
      scope,
      'tenant-1',
      actor,
    );
  });
});
