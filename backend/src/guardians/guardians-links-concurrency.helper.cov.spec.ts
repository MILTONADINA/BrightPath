import { NotFoundException } from '@nestjs/common';
import { lockLiveStudent } from '../common/lock-live-student.helper';
import { PrismaService } from '../prisma/prisma.service';
import { GuardianRelationship } from './dto/link-guardian.dto';
import { bumpGuardianRelationshipEnd } from './guardian-authority-bump.helper';
import {
  deleteGuardianStudentLink,
  unlinkGuardianStudentLink,
  updateGuardianStudentLink,
} from './guardians-links-concurrency.helper';

jest.mock('../common/lock-live-student.helper', () => ({
  lockLiveStudent: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./guardian-authority-bump.helper', () => ({
  bumpGuardianRelationshipEnd: jest.fn().mockResolvedValue(undefined),
}));

const TENANT = 'tenant-1';
const scope = { tenantWide: true, organizationIds: [] as string[] };
const LINK = { id: 'link-1', student_id: 's1', guardian_id: 'g1' };

/**
 * Outer (pre-check) and in-transaction (re-read) link lookups are scripted
 * separately. The fake supplies only the members these paths call; Object.create
 * keeps it PrismaService-shaped without a cast.
 */
function fakePrisma(outerLink: unknown, innerLink: unknown) {
  const inner = {
    student_guardians: {
      findFirst: jest.fn().mockResolvedValue(innerLink),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      update: jest.fn().mockResolvedValue({ id: 'link-1' }),
    },
  };
  const prisma = Object.assign(Object.create(PrismaService.prototype), {
    student_guardians: { findFirst: jest.fn().mockResolvedValue(outerLink) },
    $transaction: jest.fn((cb: (tx: typeof inner) => unknown) => cb(inner)),
  });
  return { prisma, inner };
}

describe('unlinkGuardianStudentLink', () => {
  beforeEach(() => jest.clearAllMocks());

  it('deletes the link under the student lock and bumps the guardian relationship', async () => {
    const { prisma, inner } = fakePrisma(LINK, { id: 'link-1' });

    await expect(
      unlinkGuardianStudentLink(prisma, 's1', 'g1', TENANT, scope),
    ).resolves.toEqual({ count: 1 });
    expect(lockLiveStudent).toHaveBeenCalledWith(inner, 's1', TENANT);
    expect(inner.student_guardians.deleteMany).toHaveBeenCalledWith({
      where: { id: 'link-1', tenant_id: TENANT },
    });
    expect(bumpGuardianRelationshipEnd).toHaveBeenCalledWith(
      inner,
      TENANT,
      'g1',
    );
  });

  it('refuses a link that does not exist before opening a transaction', async () => {
    const { prisma } = fakePrisma(null, null);

    await expect(
      unlinkGuardianStudentLink(prisma, 's1', 'g1', TENANT, scope),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses when the link is gone by the time the transaction re-reads it', async () => {
    const { prisma, inner } = fakePrisma(LINK, null);

    await expect(
      unlinkGuardianStudentLink(prisma, 's1', 'g1', TENANT, scope),
    ).rejects.toThrow('Link between student and guardian not found');
    expect(inner.student_guardians.deleteMany).not.toHaveBeenCalled();
    expect(bumpGuardianRelationshipEnd).not.toHaveBeenCalled();
  });
});

describe('deleteGuardianStudentLink', () => {
  beforeEach(() => jest.clearAllMocks());

  it('removes the link and bumps the relationship of its guardian', async () => {
    const { prisma, inner } = fakePrisma(LINK, { id: 'link-1' });

    await expect(
      deleteGuardianStudentLink(prisma, 'link-1', TENANT, scope),
    ).resolves.toEqual({ count: 1 });
    expect(lockLiveStudent).toHaveBeenCalledWith(inner, 's1', TENANT);
    expect(bumpGuardianRelationshipEnd).toHaveBeenCalledWith(
      inner,
      TENANT,
      'g1',
    );
  });

  it('refuses an unknown link id', async () => {
    const { prisma } = fakePrisma(null, null);

    await expect(
      deleteGuardianStudentLink(prisma, 'missing', TENANT, scope),
    ).rejects.toThrow('Guardian-student link not found');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a link removed concurrently inside the transaction', async () => {
    const { prisma, inner } = fakePrisma(LINK, null);

    await expect(
      deleteGuardianStudentLink(prisma, 'link-1', TENANT, scope),
    ).rejects.toThrow(NotFoundException);
    expect(inner.student_guardians.deleteMany).not.toHaveBeenCalled();
    expect(bumpGuardianRelationshipEnd).not.toHaveBeenCalled();
  });
});

describe('updateGuardianStudentLink', () => {
  beforeEach(() => jest.clearAllMocks());

  it('moves primary contact off the sibling links before writing the update', async () => {
    const { prisma, inner } = fakePrisma(LINK, LINK);

    await expect(
      updateGuardianStudentLink(
        prisma,
        'link-1',
        TENANT,
        { is_primary_contact: true, relationship: GuardianRelationship.FATHER },
        scope,
      ),
    ).resolves.toEqual({ id: 'link-1' });
    expect(inner.student_guardians.updateMany).toHaveBeenCalledWith({
      where: {
        student_id: 's1',
        tenant_id: TENANT,
        is_primary_contact: true,
        id: { not: 'link-1' },
      },
      data: { is_primary_contact: false },
    });
    expect(inner.student_guardians.update).toHaveBeenCalledWith({
      where: { id: 'link-1', tenant_id: TENANT },
      data: expect.objectContaining({
        is_primary_contact: true,
        relationship: 'father',
        updated_at: expect.any(Date),
      }),
    });
  });

  it('leaves sibling links alone when the primary flag is not raised', async () => {
    const { prisma, inner } = fakePrisma(LINK, LINK);

    await updateGuardianStudentLink(
      prisma,
      'link-1',
      TENANT,
      { relationship: GuardianRelationship.AUNT },
      scope,
    );
    expect(inner.student_guardians.updateMany).not.toHaveBeenCalled();
    expect(inner.student_guardians.update).toHaveBeenCalledTimes(1);
  });

  it('refuses a link that does not exist before opening a transaction', async () => {
    const { prisma } = fakePrisma(null, null);

    await expect(
      updateGuardianStudentLink(prisma, 'missing', TENANT, {}, scope),
    ).rejects.toThrow('Guardian-student link not found');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a link removed concurrently inside the transaction', async () => {
    const { prisma, inner } = fakePrisma(LINK, null);

    await expect(
      updateGuardianStudentLink(
        prisma,
        'link-1',
        TENANT,
        { is_primary_contact: true },
        scope,
      ),
    ).rejects.toThrow('Guardian-student link not found');
    expect(inner.student_guardians.updateMany).not.toHaveBeenCalled();
    expect(inner.student_guardians.update).not.toHaveBeenCalled();
  });
});
