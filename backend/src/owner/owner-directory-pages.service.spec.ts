import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { OwnerDirectoryPagesService } from './owner-directory-pages.service';

describe('OwnerDirectoryPagesService', () => {
  const organizations = {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    count: jest.fn(),
  };
  const schools = { findMany: jest.fn(), count: jest.fn() };
  const service = new OwnerDirectoryPagesService({
    organizations,
    schools,
  } as never);

  beforeEach(() => jest.clearAllMocks());

  it('keeps an organization directory bounded and tenant-scoped', async () => {
    organizations.findMany.mockResolvedValue([
      { id: 'o1', name: 'Alpha' },
      { id: 'o2', name: 'Beta' },
    ]);
    organizations.count.mockResolvedValue(2);

    const page = await service.organizations('tenant-a', { limit: 1 });

    expect(page.data).toEqual([{ id: 'o1', name: 'Alpha' }]);
    expect(page.meta).toMatchObject({ total: 2, limit: 1, hasMore: true });
    expect(organizations.findMany).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-a', parent_organization_id: null },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take: 2,
    });
  });

  it('scopes a school page to both organization and tenant', async () => {
    organizations.findFirst.mockResolvedValue({ id: 'org-a', type: 'group' });
    schools.findMany.mockResolvedValue([]);
    schools.count.mockResolvedValue(0);

    await service.schools('org-a', 'tenant-a', { limit: 25 });

    expect(schools.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 'tenant-a',
          organizations: {
            is: {
              tenant_id: 'tenant-a',
              parent_organization_id: 'org-a',
              type: 'school',
            },
          },
        },
        take: 26,
      }),
    );
  });

  it('fails closed without tenant context', async () => {
    await expect(service.organizations('', {})).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('advances a valid organization name cursor without duplicates', async () => {
    organizations.findMany
      .mockResolvedValueOnce([
        { id: 'o1', name: 'Alpha' },
        { id: 'o2', name: 'Beta' },
      ])
      .mockResolvedValueOnce([]);
    organizations.count.mockResolvedValue(2);

    const first = await service.organizations('tenant-a', { limit: 1 });
    await service.organizations('tenant-a', {
      after: first.meta.nextCursor ?? undefined,
      limit: 1,
    });

    expect(first.meta.nextCursor).toEqual(expect.any(String));
    expect(organizations.findMany.mock.calls[1][0]).toEqual({
      where: {
        AND: [
          { tenant_id: 'tenant-a', parent_organization_id: null },
          {
            OR: [
              { name: { gt: 'Alpha' } },
              { name: 'Alpha', id: { gt: 'o1' } },
            ],
          },
        ],
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take: 2,
    });
  });

  it('rejects malformed cursors and missing school tenant context', async () => {
    await expect(
      service.organizations('tenant-a', { after: 'not-json' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.schools('org-a', '', {})).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(organizations.findMany).not.toHaveBeenCalled();
    expect(schools.findMany).not.toHaveBeenCalled();
  });

  it('rejects a decoded name cursor without a stable row id', async () => {
    const invalid = Buffer.from(JSON.stringify({ name: 'Alpha' })).toString(
      'base64url',
    );

    await expect(
      service.organizations('tenant-a', { after: invalid }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(organizations.findMany).not.toHaveBeenCalled();
  });
});
