import { Prisma } from '@prisma/client';
import {
  LibraryCustodyConflictException,
  recordLibraryIntentConflict,
} from './library-intent-conflict.helper';

const context = {
  scope: {
    tenantId: 'tenant-1',
    organizationId: 'school-1',
    operation: 'copy.loan',
    intentId: 'idem-test-1',
  },
  digest: 'digest-1',
  resourceId: 'copy-1',
};

describe('recordLibraryIntentConflict', () => {
  it('writes nothing unless the failure is a new custody conflict', async () => {
    const create = jest.fn();
    const prisma = { library_intent_conflicts: { create } };
    await recordLibraryIntentConflict(prisma as never, undefined, new Error('x'));
    await recordLibraryIntentConflict(
      prisma as never,
      context,
      new Error('x'),
    );
    await recordLibraryIntentConflict(
      prisma as never,
      context,
      new LibraryCustodyConflictException(
        'copy_on_loan',
        'on loan',
        true,
      ),
    );
    expect(create).not.toHaveBeenCalled();
  });

  it('stores the conflict and ignores a duplicate insert', async () => {
    const create = jest.fn(async () => ({ id: 'row-1' }));
    const prisma = { library_intent_conflicts: { create } };
    const failure = new LibraryCustodyConflictException(
      'copy_unavailable',
      'unavailable',
    );
    await recordLibraryIntentConflict(prisma as never, context, failure);
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 'tenant-1',
        organization_id: 'school-1',
        intent_id: 'idem-test-1',
        resource_id: 'copy-1',
        reason: 'copy_unavailable',
      }),
    });

    create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    await expect(
      recordLibraryIntentConflict(prisma as never, context, failure),
    ).resolves.toBeUndefined();

    create.mockRejectedValueOnce(new Error('db down'));
    await expect(
      recordLibraryIntentConflict(prisma as never, context, failure),
    ).resolves.toBeUndefined();
  });
});
