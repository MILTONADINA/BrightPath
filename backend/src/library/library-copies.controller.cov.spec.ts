import { LibraryCopiesController } from './library-copies.controller';

jest.mock('../common/organization-tenant-guard', () => ({
  resolveActorCapabilityOrganizationId: jest.fn(async () => 'school-1'),
}));

describe('LibraryCopiesController', () => {
  const copies = {
    listCopies: jest.fn(async () => ({ data: [] })),
    registerCopy: jest.fn(async () => ({ id: 'copy-1' })),
    retireCopy: jest.fn(async () => ({ id: 'copy-1' })),
  };
  const prisma = { tag: 'prisma' };
  const controller = new LibraryCopiesController(
    copies as never,
    prisma as never,
  );
  const req = { user: { tenant_id: 'tenant-1', sub: 'actor-1' } };

  it('lists copies for the caller', async () => {
    const query = { limit: 20 };
    await expect(
      controller.listCopies(query as never, req as never),
    ).resolves.toEqual({
      data: [],
    });
    expect(copies.listCopies).toHaveBeenCalledWith(
      'tenant-1',
      'actor-1',
      query,
    );
  });

  it('registers a copy in the actor school when the body omits one', async () => {
    await controller.registerCopy(
      { copy_identifier: 'C-1' } as never,
      req as never,
    );
    expect(copies.registerCopy).toHaveBeenCalledWith(
      { copy_identifier: 'C-1', organization_id: 'school-1' },
      'tenant-1',
      'actor-1',
    );
  });

  it('retires a copy at the version the caller read', async () => {
    const body = { expected_version: 3, intent_id: 'idem-test-1' };
    await expect(
      controller.retireCopy('copy-1', body as never, req as never),
    ).resolves.toEqual({ id: 'copy-1' });
    expect(copies.retireCopy).toHaveBeenCalledWith(
      'copy-1',
      3,
      'tenant-1',
      'actor-1',
      'idem-test-1',
    );
  });
});
