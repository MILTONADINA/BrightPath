import { Test } from '@nestjs/testing';
import { PrincipalApprovalsListService } from './principal-approvals-list.service';
import { PrincipalApprovalsService } from './principal-approvals.service';
import {
  WORK_LEAVE_GRANTS,
  type WorkLeaveGrantPort,
} from '../common/capabilities/work-and-leave.capabilities';
import { PrismaService } from '../prisma/prisma.service';

/** DLP-3 / DLP-3a / DLP-4: each aggregate section answers on its own. */

const NOT_GRANTED = {
  response: expect.objectContaining({
    code: 'WORK_LEAVE.CAPABILITY.NOT_GRANTED',
  }),
};

function fakePrisma(roles: { tenantWide: boolean; schools: string[] }) {
  return {
    profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }) },
    user_roles: {
      findFirst: jest
        .fn()
        .mockResolvedValue(roles.tenantWide ? { id: 'role-1' } : null),
      findMany: jest
        .fn()
        .mockResolvedValue(
          roles.schools.map((organization_id) => ({ organization_id })),
        ),
    },
    assessments: { count: jest.fn().mockResolvedValue(3) },
    leave_requests: {
      count: jest.fn().mockResolvedValue(2),
      findMany: jest.fn().mockResolvedValue([]),
    },
    $queryRaw: jest.fn().mockResolvedValue([{ count: 5 }]),
  };
}

const TENANT_WIDE = { tenantWide: true, schools: [] };
const ONE_SCHOOL = { tenantWide: false, schools: ['school-a'] };
const GRANTED = { tenantWide: true, organizationIds: [] };

/** Both projection services over the fake; with no `grants` none is bound. */
async function services(
  prisma: ReturnType<typeof fakePrisma>,
  grants?: WorkLeaveGrantPort,
) {
  const module = await Test.createTestingModule({
    providers: [
      PrincipalApprovalsService,
      PrincipalApprovalsListService,
      { provide: PrismaService, useValue: prisma },
      ...(grants ? [{ provide: WORK_LEAVE_GRANTS, useValue: grants }] : []),
    ],
  }).compile();
  return {
    counts: module.get(PrincipalApprovalsService),
    list: module.get(PrincipalApprovalsListService),
  };
}

async function setup(
  roles: { tenantWide: boolean; schools: string[] },
  scopeFor: WorkLeaveGrantPort['scopeFor'],
) {
  const prisma = fakePrisma(roles);
  const grants = { scopeFor: jest.fn(scopeFor) };
  return { prisma, ...(await services(prisma, grants)) };
}

const noGrant = () => Promise.resolve(null);
const granted = () => Promise.resolve(GRANTED);

describe('AC1 a missing leave authority withholds only the leave figure', () => {
  it.each([
    ['no grant', noGrant],
    [
      'a grant with no school',
      () => Promise.resolve({ tenantWide: false, organizationIds: [] }),
    ],
  ])(
    '%s: the other figures are answered and leave is null',
    async (_label, scopeFor) => {
      const { prisma, counts } = await setup(TENANT_WIDE, scopeFor);
      await expect(counts.countsForUser('u1')).resolves.toStrictEqual({
        assessments: 3,
        expenses: 5,
        leaveRequests: null,
      });
      expect(prisma.leave_requests.count).not.toHaveBeenCalled();
    },
  );

  it('no bound grant source behaves as a missing grant', async () => {
    const prisma = fakePrisma(TENANT_WIDE);
    const { counts } = await services(prisma);
    await expect(counts.countsForUser('u1')).resolves.toStrictEqual({
      assessments: 3,
      expenses: 5,
      leaveRequests: null,
    });
    expect(prisma.leave_requests.count).not.toHaveBeenCalled();
  });
});

describe('AC2 failures still refuse the whole request', () => {
  it('a grant-source failure propagates and no figure is read', async () => {
    const { prisma, counts } = await setup(TENANT_WIDE, () =>
      Promise.reject(new Error('grant-source-down')),
    );
    await expect(counts.countsForUser('u1')).rejects.toThrow(
      'grant-source-down',
    );
    expect(prisma.assessments.count).not.toHaveBeenCalled();
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(prisma.leave_requests.count).not.toHaveBeenCalled();
  });

  it.each([
    ['with a grant', granted, { tenant_id: 't2' }],
    ['without a grant', noGrant, { tenant_id: 't2' }],
    ['with the leave-side tenant unresolved', noGrant, null],
  ])(
    'a tenant mismatch %s is refused before any count is read',
    async (_label, scopeFor, secondProfile) => {
      const { prisma, counts } = await setup(TENANT_WIDE, scopeFor);
      prisma.profiles.findUnique
        .mockResolvedValueOnce({ tenant_id: 't1' })
        .mockResolvedValueOnce(secondProfile);
      await expect(counts.countsForUser('u1')).rejects.toMatchObject(
        NOT_GRANTED,
      );
      expect(prisma.assessments.count).not.toHaveBeenCalled();
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
      expect(prisma.leave_requests.count).not.toHaveBeenCalled();
    },
  );
});

describe('AC3 an expense figure that is not counted is null, never zero', () => {
  it.each([
    ['with a leave grant', granted, 2],
    ['without a leave grant', noGrant, null],
  ])(
    'a school-scoped caller %s gets expenses null',
    async (_label, scopeFor, leaveRequests) => {
      const { prisma, counts } = await setup(ONE_SCHOOL, scopeFor);
      await expect(counts.countsForUser('u1')).resolves.toStrictEqual({
        assessments: 3,
        expenses: null,
        leaveRequests,
      });
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    },
  );

  it('a tenant-wide caller gets the tenant expense count', async () => {
    const { prisma, counts } = await setup(TENANT_WIDE, granted);
    await expect(counts.countsForUser('u1')).resolves.toStrictEqual({
      assessments: 3,
      expenses: 5,
      leaveRequests: 2,
    });
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });
});

describe('AC4 the leave-only reads keep their refusal', () => {
  it('the single leave count answers 403 without the grant', async () => {
    const { prisma, counts } = await setup(TENANT_WIDE, noGrant);
    await expect(counts.leaveRequestsCountForUser('u1')).rejects.toMatchObject(
      NOT_GRANTED,
    );
    expect(prisma.leave_requests.count).not.toHaveBeenCalled();
  });

  it('the leave queue answers 403 without the grant', async () => {
    const { prisma, list } = await setup(TENANT_WIDE, noGrant);
    await expect(list.pendingLeaveRequests('u1')).rejects.toMatchObject(
      NOT_GRANTED,
    );
    expect(prisma.leave_requests.findMany).not.toHaveBeenCalled();
  });
});
