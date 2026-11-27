import { BadRequestException, NotFoundException } from '@nestjs/common';
import {
  assertActivityStudentReadScope,
  assertActivityStudentScope,
  assertParticipationScope,
  participationOrganizationWhere,
} from './activities-participation-scope.helper';
import { resolveActorCapabilityOrganizationScope } from '../common/organization-scope.helper';

jest.mock('../common/organization-scope.helper', () => ({
  ...jest.requireActual('../common/organization-scope.helper'),
  resolveActorCapabilityOrganizationScope: jest.fn(),
}));

const resolveScope = resolveActorCapabilityOrganizationScope as jest.Mock;
const find = (v: unknown) => ({ findFirst: jest.fn().mockResolvedValue(v) });

beforeEach(() =>
  resolveScope.mockResolvedValue({
    tenantWide: false,
    organizationIds: ['o1'],
  }),
);

describe('assertActivityStudentScope', () => {
  it('rejects a missing student, a missing activity, and a cross-school pair', async () => {
    const noStudent = {
      students: find(null),
      extra_curricular_activities: find({ id: 'a', organization_id: 'o1' }),
    };
    await expect(
      assertActivityStudentScope(noStudent as never, 't1', 'u1', 's', 'a', [
        'admin',
      ]),
    ).rejects.toThrow('Student not found');
    const noActivity = {
      students: find({ id: 's', organization_id: 'o1' }),
      extra_curricular_activities: find(null),
    };
    await expect(
      assertActivityStudentScope(noActivity as never, 't1', 'u1', 's', 'a', [
        'admin',
      ]),
    ).rejects.toThrow('Activity not found');
    const cross = {
      students: find({ id: 's', organization_id: 'o2' }),
      extra_curricular_activities: find({ id: 'a', organization_id: 'o1' }),
    };
    await expect(
      assertActivityStudentScope(cross as never, 't1', 'u1', 's', 'a', [
        'admin',
      ]),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(resolveScope).not.toHaveBeenCalled();
  });
});

describe('assertParticipationScope', () => {
  const row = (studentOrg: string, activityOrg: string) => ({
    id: 'p1',
    status: 'active',
    activity_id: 'a1',
    students: { organization_id: studentOrg },
    extra_curricular_activities: { organization_id: activityOrg },
  });

  it('rejects unknown participation and cross-school participation', async () => {
    await expect(
      assertParticipationScope(
        { activity_participation: find(null) } as never,
        't1',
        'u1',
        'p1',
        ['admin'],
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      assertParticipationScope(
        { activity_participation: find(row('o2', 'o1')) } as never,
        't1',
        'u1',
        'p1',
        ['admin'],
      ),
    ).rejects.toThrow('Participation crosses school boundaries');
  });

  it('returns the participation only when the actor scope covers the activity school', async () => {
    const prisma = { activity_participation: find(row('o1', 'o1')) };
    await expect(
      assertParticipationScope(prisma as never, 't1', 'u1', 'p1', ['admin']),
    ).resolves.toMatchObject({ id: 'p1' });
    expect(
      prisma.activity_participation.findFirst.mock.calls[0][0].where,
    ).toEqual({ id: 'p1', tenant_id: 't1' });
    resolveScope.mockResolvedValue({
      tenantWide: false,
      organizationIds: ['other'],
    });
    await expect(
      assertParticipationScope(prisma as never, 't1', 'u1', 'p1', ['admin']),
    ).rejects.toBeDefined();
  });
});

describe('participationOrganizationWhere', () => {
  it('is unrestricted for tenant-wide actors and school-scoped otherwise', async () => {
    resolveScope.mockResolvedValueOnce({
      tenantWide: true,
      organizationIds: [],
    });
    await expect(
      participationOrganizationWhere({} as never, 't1', 'u1', ['admin']),
    ).resolves.toEqual({});
    await expect(
      participationOrganizationWhere({} as never, 't1', 'u1', ['admin']),
    ).resolves.toEqual({
      extra_curricular_activities: { organization_id: { in: ['o1'] } },
      students: { organization_id: { in: ['o1'] } },
    });
  });
});

describe('assertActivityStudentReadScope', () => {
  it('rejects unknown students and students outside the actor school', async () => {
    await expect(
      assertActivityStudentReadScope(
        { students: find(null) } as never,
        't1',
        'u1',
        's',
        ['admin'],
      ),
    ).rejects.toThrow('Student not found');
    const prisma = { students: find({ organization_id: 'o2' }) };
    await expect(
      assertActivityStudentReadScope(prisma as never, 't1', 'u1', 's', [
        'admin',
      ]),
    ).rejects.toBeDefined();
    expect(prisma.students.findFirst.mock.calls[0][0].where).toEqual({
      id: 's',
      tenant_id: 't1',
      deleted_at: null,
    });
    const ok = { students: find({ organization_id: 'o1' }) };
    await expect(
      assertActivityStudentReadScope(ok as never, 't1', 'u1', 's', ['admin']),
    ).resolves.toBeUndefined();
  });
});
