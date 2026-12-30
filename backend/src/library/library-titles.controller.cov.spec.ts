import { LibraryTitlesController } from './library-titles.controller';

jest.mock('../common/organization-tenant-guard', () => ({
  resolveActorCapabilityOrganizationId: jest.fn(async () => 'school-1'),
}));

import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';

describe('LibraryTitlesController', () => {
  const titles = {
    createTitle: jest.fn(async () => ({ id: 'title-1' })),
    listTitles: jest.fn(async () => ({ data: [] })),
    getTitle: jest.fn(async () => ({ id: 'title-1' })),
    updateTitle: jest.fn(async () => ({ id: 'title-1' })),
  };
  const prisma = { tag: 'prisma' };
  const controller = new LibraryTitlesController(
    titles as never,
    prisma as never,
  );
  const req = { user: { tenant_id: 'tenant-1', sub: 'actor-1' } };

  it('creates a title in the body school and falls back to the actor school', async () => {
    const withSchool = { organization_id: 'school-body', title: 'Algebra' };
    await expect(
      controller.createTitle(withSchool as never, req as never),
    ).resolves.toEqual({ id: 'title-1' });
    expect(titles.createTitle).toHaveBeenCalledWith(
      withSchool,
      'tenant-1',
      'actor-1',
    );

    await controller.createTitle({ title: 'Geometry' } as never, req as never);
    expect(resolveActorCapabilityOrganizationId).toHaveBeenCalledWith(
      prisma,
      'tenant-1',
      'actor-1',
      ['admin', 'librarian'],
    );
    expect(titles.createTitle).toHaveBeenLastCalledWith(
      { title: 'Geometry', organization_id: 'school-1' },
      'tenant-1',
      'actor-1',
    );
  });

  it('lists, reads and updates a title for the caller', async () => {
    const query = { limit: 10 };
    await expect(
      controller.listTitles(query as never, req as never),
    ).resolves.toEqual({
      data: [],
    });
    expect(titles.listTitles).toHaveBeenCalledWith(
      'tenant-1',
      'actor-1',
      query,
    );

    await expect(controller.getTitle('title-1', req as never)).resolves.toEqual(
      {
        id: 'title-1',
      },
    );
    expect(titles.getTitle).toHaveBeenCalledWith(
      'title-1',
      'tenant-1',
      'actor-1',
    );

    const patch = { title: 'Revised' };
    await expect(
      controller.updateTitle('title-1', patch as never, req as never),
    ).resolves.toEqual({ id: 'title-1' });
    expect(titles.updateTitle).toHaveBeenCalledWith(
      'title-1',
      'tenant-1',
      'actor-1',
      patch,
    );
  });
});
