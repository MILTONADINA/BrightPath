import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { LibraryLicencesService } from './library-licences.service';

jest.mock('./library-organization-scope.helper', () => ({
  resolveLibraryActorScope: jest.fn(async () => ({
    tenantWide: true,
    organizationIds: [],
  })),
  assertLibraryBookOrganization: jest.fn(),
}));
jest.mock('./library-licence-lock.helper', () => ({
  lockLicence: jest.fn(async () => ({
    id: 'lic-1',
    organization_id: 'school-1',
    version: 2,
  })),
}));
jest.mock('./library-audit.helper', () => ({
  auditLibraryMutation: jest.fn(async () => undefined),
}));
jest.mock('./library-list-pages.helper', () => ({
  listLibraryLicencesPage: jest.fn(async () => ({ data: [] })),
}));

import { listLibraryLicencesPage } from './library-list-pages.helper';

const duplicate = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'test',
  });

function txFor(overrides: Record<string, unknown> = {}) {
  const tx = {
    library_intents: {
      findFirst: jest.fn(async () => null),
      create: jest.fn(async () => ({})),
    },
    library_licences: {
      create: jest.fn(async () => ({ id: 'lic-1' })),
      updateMany: jest.fn(async () => ({ count: 1 })),
      findFirst: jest.fn(async () => ({ id: 'lic-1', version: 3 })),
    },
    library_licence_seats: {
      count: jest.fn(async () => 4),
    },
    ...overrides,
  };
  return tx;
}

describe('LibraryLicencesService edges', () => {
  const data = {
    organization_id: 'school-1',
    entitlement_ref: 'ent-1',
    concurrency_limit: 2,
    expires_at: '2026-12-01T00:00:00.000Z',
    intent_id: 'idem-test-1',
  };

  it('maps a duplicate entitlement to a conflict and rethrows other errors', async () => {
    const tx = txFor();
    tx.library_licences.create.mockRejectedValue(duplicate());
    const prisma = {
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const service = new LibraryLicencesService(prisma as never);
    await expect(
      service.registerLicence(data, 'tenant-1', 'actor-1'),
    ).rejects.toBeInstanceOf(ConflictException);

    tx.library_licences.create.mockRejectedValue(new Error('db down'));
    await expect(
      service.registerLicence(data, 'tenant-1', 'actor-1'),
    ).rejects.toThrow('db down');
  });

  it('lists licences inside the actor scope', async () => {
    const prisma = {};
    const service = new LibraryLicencesService(prisma as never);
    const query = { limit: 10 };
    await expect(
      service.listLicences('tenant-1', 'actor-1', query as never),
    ).resolves.toEqual({ data: [] });
    expect(listLibraryLicencesPage).toHaveBeenCalledWith(
      prisma,
      'tenant-1',
      { tenantWide: true, organizationIds: [] },
      query,
    );
  });

  it('refuses a stale version, a limit below seated users, a lost update and a missing row', async () => {
    const tx = txFor();
    const prisma = {
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const service = new LibraryLicencesService(prisma as never);
    const change = (over: Record<string, unknown> = {}) =>
      service.changeLicence('lic-1', 'tenant-1', 'actor-1', {
        expected_version: 2,
        intent_id: 'idem-test-2',
        ...over,
      } as never);

    await expect(change({ expected_version: 1 })).rejects.toBeInstanceOf(
      ConflictException,
    );
    await expect(change({ concurrency_limit: 1 })).rejects.toBeInstanceOf(
      ConflictException,
    );

    tx.library_licences.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(change({ concurrency_limit: 8 })).rejects.toBeInstanceOf(
      ConflictException,
    );

    tx.library_licences.findFirst.mockResolvedValueOnce(null);
    await expect(change()).rejects.toBeInstanceOf(NotFoundException);

    await expect(
      change({ expires_at: '2027-01-01T00:00:00.000Z' }),
    ).resolves.toEqual({
      id: 'lic-1',
      version: 3,
    });
  });

  it('replays a stored register and change intent for the same school', async () => {
    const tx = txFor({
      library_intents: {
        findFirst: jest.fn(async () => ({
          organization_id: 'school-1',
          operation: 'licence.register',
          digest: 'will-be-replaced',
          resource_id: 'lic-1',
        })),
        create: jest.fn(),
      },
    });
    const { libraryIntentDigest } = jest.requireActual(
      './library-intent.helper',
    ) as typeof import('./library-intent.helper');
    const digest = libraryIntentDigest('licence.register', {
      organization_id: 'school-1',
      entitlement_ref: 'ent-1',
      concurrency_limit: 2,
      expires_at: '2026-12-01T00:00:00.000Z',
    });
    tx.library_intents.findFirst.mockResolvedValue({
      organization_id: 'school-1',
      operation: 'licence.register',
      digest,
      resource_id: 'lic-9',
    });
    tx.library_licences.findFirst.mockResolvedValue({ id: 'lic-9' });
    const prisma = {
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const service = new LibraryLicencesService(prisma as never);
    await expect(
      service.registerLicence(data, 'tenant-1', 'actor-1'),
    ).resolves.toEqual({ id: 'lic-9' });
    expect(tx.library_licences.findFirst).toHaveBeenCalledWith({
      where: { id: 'lic-9', tenant_id: 'tenant-1' },
    });

    const changeDigest = libraryIntentDigest('licence.change', {
      id: 'lic-1',
      expected_version: 2,
    });
    tx.library_intents.findFirst.mockResolvedValue({
      organization_id: 'school-1',
      operation: 'licence.change',
      digest: changeDigest,
      resource_id: 'lic-1',
    });
    tx.library_licences.findFirst.mockResolvedValue({
      id: 'lic-1',
      version: 3,
    });
    await expect(
      service.changeLicence('lic-1', 'tenant-1', 'actor-1', {
        expected_version: 2,
        intent_id: 'idem-test-2',
      } as never),
    ).resolves.toEqual({ id: 'lic-1', version: 3 });
  });
});
