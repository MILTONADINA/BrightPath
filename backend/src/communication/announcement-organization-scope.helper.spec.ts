import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  announcementOrganizationWhere,
  createOrganizationAnnouncement,
  removeOrganizationAnnouncement,
  updateOrganizationAnnouncement,
} from './announcement-organization-scope.helper';

describe('announcement organization ownership (INV-TENANCY-002)', () => {
  const prisma = {
    profiles: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
    organizations: { findMany: jest.fn() },
    classes: { findFirst: jest.fn() },
    announcements: {
      create: jest.fn(),
      updateMany: jest.fn(),
      findFirst: jest.fn(),
      deleteMany: jest.fn(),
    },
  } as any;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
    prisma.profiles.findFirst.mockResolvedValue({
      organization_id: 'school-B',
    });
    prisma.classes.findFirst.mockResolvedValue({ id: 'class-A' });
    prisma.announcements.create.mockResolvedValue({ id: 'announcement-A' });
  });

  it('stamps the organization carried by the create-authorizing role row', async () => {
    await createOrganizationAnnouncement(
      prisma,
      {
        title: 'School A',
        content: 'Only A',
        target_audience: 'all',
        target_class_id: 'class-A',
        publish_at: new Date(),
        tenant_id: 'body-tenant-is-ignored',
        author_id: 'body-author-is-ignored',
      },
      'actor-1',
      [{ role: 'admin', organization_id: 'school-A' }],
    );

    expect(prisma.classes.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'class-A',
        tenant_id: 'tenant-1',
        organization_id: 'school-A',
      },
      select: { id: true },
    });
    expect(prisma.announcements.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 'tenant-1',
        organization_id: 'school-A',
        author_id: 'actor-1',
      }),
      omit: { department_id: true, organization_id: true },
    });
  });

  it('names the queued migration when organization ownership is not applied', async () => {
    prisma.announcements.create.mockRejectedValueOnce({ code: 'P2022' });
    await expect(
      createOrganizationAnnouncement(
        prisma,
        { title: 'School A' } as any,
        'actor-1',
        [{ role: 'admin', organization_id: 'school-A' }],
      ),
    ).rejects.toMatchObject({
      status: 503,
      migration: '20260817021000_w008_hod_authority_and_scoping.sql',
    });
  });

  it('fails closed when tenant-wide authority has ambiguous school context', async () => {
    prisma.profiles.findFirst.mockResolvedValue({ organization_id: null });
    prisma.organizations.findMany.mockResolvedValue([
      { id: 'school-A' },
      { id: 'school-B' },
    ]);
    await expect(
      createOrganizationAnnouncement(
        prisma,
        { title: 'Ambiguous' } as any,
        'actor-1',
        [{ role: 'admin', organization_id: null }],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.announcements.create).not.toHaveBeenCalled();
  });

  it('never treats legacy NULL ownership as tenant-wide content', () => {
    expect(
      announcementOrganizationWhere([{ role: 'admin', organization_id: null }]),
    ).toEqual({ organization_id: { not: null } });
    expect(
      announcementOrganizationWhere([
        { role: 'student', organization_id: 'school-B' },
      ]),
    ).toEqual({ organization_id: { in: ['school-B'] } });
  });

  it('updates atomically inside tenant plus immutable organization scope', async () => {
    prisma.announcements.updateMany.mockResolvedValue({ count: 1 });
    prisma.announcements.findFirst.mockResolvedValue({
      id: 'announcement-A',
      title: 'Updated',
    });
    await expect(
      updateOrganizationAnnouncement(
        prisma,
        'announcement-A',
        { title: 'Updated' },
        'tenant-1',
        [{ role: 'admin', organization_id: 'school-A' }],
      ),
    ).resolves.toMatchObject({ title: 'Updated' });
    expect(prisma.announcements.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'announcement-A',
        tenant_id: 'tenant-1',
        organization_id: { in: ['school-A'] },
      },
      data: { title: 'Updated' },
    });
  });

  it('does not delete an announcement outside the actor organization', async () => {
    prisma.announcements.deleteMany.mockResolvedValue({ count: 0 });
    await expect(
      removeOrganizationAnnouncement(prisma, 'announcement-B', 'tenant-1', [
        { role: 'admin', organization_id: 'school-A' },
      ]),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
