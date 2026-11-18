import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assignPlacementSupervisor } from './tvet-placement-supervisor.helper';
import { assertPlacementCapability } from './tvet-placement-capability.guard';

jest.mock('./tvet-placement-capability.guard', () => ({
  assertPlacementCapability: jest.fn(),
}));

const codeOf = (e: unknown) =>
  ((e as DomainException).getResponse() as { code?: string }).code;
const STAFF = {
  intent_id: 'i1',
  kind: 'staff',
  staff_user_id: 'u-sup',
  reason: 'r',
};
const EXT = {
  intent_id: 'i2',
  kind: 'external_contact',
  external_contact_name: 'Mentor',
  reason: 'r',
  replaces_assignment_id: 'asg-1',
};

function makePrisma() {
  const prisma = {
    industry_attachments: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ students: { organization_id: 'org-1' } }),
    },
    user_roles: { findFirst: jest.fn().mockResolvedValue({ id: 'ur' }) },
    placement_supervisor_assignments: {
      findFirst: jest.fn().mockResolvedValue(null),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      create: jest.fn(async ({ data }: { data: object }) => ({
        id: 'asg-new',
        ...data,
      })),
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  return prisma;
}
const audit = { logAwait: jest.fn() };
const run = (
  prisma: ReturnType<typeof makePrisma>,
  input: Record<string, unknown> = STAFF,
  organizationScope?: object,
) =>
  assignPlacementSupervisor(prisma as never, audit as never, {} as never, {
    placementId: 'pl-1',
    tenantId: 't1',
    actorId: 'admin-1',
    input: input as never,
    organizationScope: organizationScope as never,
  });

beforeEach(() => jest.clearAllMocks());

describe('assignPlacementSupervisor', () => {
  it('hides a placement outside the caller school scope', async () => {
    const prisma = makePrisma();
    prisma.industry_attachments.findFirst.mockResolvedValue(null);
    await expect(
      run(prisma, STAFF, { tenantWide: false, organizationIds: ['org-9'] }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      prisma.industry_attachments.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ id: 'pl-1', tenant_id: 't1' });
    expect(assertPlacementCapability).not.toHaveBeenCalled();
  });

  it('replays the same intent and refuses a divergent reuse', async () => {
    const prisma = makePrisma();
    const stored = {
      kind: 'staff',
      staff_user_id: 'u-sup',
      external_contact_name: null,
      reason: 'r',
    };
    prisma.placement_supervisor_assignments.findFirst.mockResolvedValueOnce(
      stored,
    );
    await expect(run(prisma)).resolves.toBe(stored);
    prisma.placement_supervisor_assignments.findFirst.mockResolvedValueOnce({
      ...stored,
      kind: 'external_contact',
    });
    await expect(run(prisma, EXT)).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses a staff supervisor without a role in the school', async () => {
    const prisma = makePrisma();
    prisma.user_roles.findFirst.mockResolvedValue(null);
    await expect(run(prisma)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.user_roles.findFirst.mock.calls[0][0].where).toEqual({
      user_id: 'u-sup',
      tenant_id: 't1',
      OR: [{ organization_id: null }, { organization_id: 'org-1' }],
    });
  });

  it('refuses a replacement of a different current assignment as stale', async () => {
    const prisma = makePrisma();
    prisma.placement_supervisor_assignments.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'asg-other' });
    expect(codeOf(await run(prisma, EXT).catch((e: unknown) => e))).toBe(
      ErrorCode.WORKFLOW_VERSION_STALE,
    );
    expect(prisma.user_roles.findFirst).not.toHaveBeenCalled();
  });

  it('assigns the first supervisor without closing anything', async () => {
    const prisma = makePrisma();
    await expect(run(prisma)).resolves.toMatchObject({
      kind: 'staff',
      staff_user_id: 'u-sup',
      external_contact_name: null,
      replaces_id: null,
      organization_id: 'org-1',
    });
    expect(
      prisma.placement_supervisor_assignments.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('closes the current assignment and appends the replacement', async () => {
    const prisma = makePrisma();
    prisma.placement_supervisor_assignments.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'asg-1' });
    await expect(run(prisma, EXT)).resolves.toMatchObject({
      kind: 'external_contact',
      staff_user_id: null,
      replaces_id: 'asg-1',
    });
    expect(
      prisma.placement_supervisor_assignments.updateMany.mock.calls[0][0].where,
    ).toEqual({
      id: 'asg-1',
      tenant_id: 't1',
      placement_id: 'pl-1',
      valid_to: null,
    });
    expect(audit.logAwait.mock.calls[0][0].changes.replaces_id).toBe('asg-1');
  });

  it('treats a lost close as stale and a raced intent as a replay', async () => {
    const prisma = makePrisma();
    prisma.placement_supervisor_assignments.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'asg-1' });
    prisma.placement_supervisor_assignments.updateMany.mockResolvedValueOnce({
      count: 0,
    });
    expect(codeOf(await run(prisma, EXT).catch((e: unknown) => e))).toBe(
      ErrorCode.WORKFLOW_VERSION_STALE,
    );

    prisma.placement_supervisor_assignments.create.mockRejectedValueOnce(
      new Error('unique'),
    );
    const winner = { id: 'asg-w' };
    prisma.placement_supervisor_assignments.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(winner);
    await expect(run(prisma)).resolves.toBe(winner);

    prisma.placement_supervisor_assignments.create.mockRejectedValueOnce(
      new Error('unique'),
    );
    await expect(run(prisma)).rejects.toBeInstanceOf(ConflictException);
  });
});
