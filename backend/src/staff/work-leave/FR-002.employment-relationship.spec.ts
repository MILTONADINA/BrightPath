import { recordRelationship } from './work-leave-terms.helper';
import {
  actor,
  fakeDeps,
  STAFF_ID,
  uuid,
  writtenModels,
} from './work-leave-fixture.spec-helper';

const body = {
  intent_id: uuid(1),
  contract_evidence_kind: 'CONTRACT_REFERENCE' as const,
  contract_evidence_ref: 'HR-2026-01',
  starts_on: '2026-01-01',
};

describe('FR-002 employment relationship is tenant and leaf-school scoped', () => {
  it('answers not found for a staff member outside the caller leaf school', async () => {
    const f = fakeDeps();
    f.prisma.staff.findFirst.mockResolvedValue(null);
    await expect(
      recordRelationship(f.deps, actor, STAFF_ID, body),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
    const where = f.prisma.staff.findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({
      tenant_id: actor.tenantId,
      deleted_at: null,
    });
    expect(where.AND).toBeDefined();
  });

  it('rejects an overlapping relationship', async () => {
    const f = fakeDeps();
    f.prisma.employment_relationships.findMany.mockResolvedValue([
      { starts_on: new Date('2025-09-01'), ends_on: null },
    ]);
    await expect(
      recordRelationship(f.deps, actor, STAFF_ID, body),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.EFFECTIVE.OVERLAP' });
  });

  it('records contract evidence and creates no access grant or role', async () => {
    const f = fakeDeps();
    await recordRelationship(f.deps, actor, STAFF_ID, body);
    expect(writtenModels(f.prisma)).toEqual(['employment_relationships']);
  });

  it('refuses without the relationship capability (role labels grant nothing)', async () => {
    const f = fakeDeps({ granted: false });
    await expect(
      recordRelationship(f.deps, actor, STAFF_ID, body),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CAPABILITY.NOT_GRANTED' });
  });
});
