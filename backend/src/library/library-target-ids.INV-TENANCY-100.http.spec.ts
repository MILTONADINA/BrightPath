import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestSnapshotReads } from '../auth/request-snapshot-prisma.spec-helper';
import {
  FOREIGN,
  FOREIGN_TENANT,
  LOCAL,
  MISSING,
  SCHOOL,
  SIBLING,
  SIBLING_SCHOOL,
  TENANT,
  authenticate,
  refusal,
  table,
} from '../auth/school-existence-opacity.spec-helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { LibraryReleaseGuard } from './library-release-gate.guard';
import { LIBRARY_CAPABILITY_GRANTS } from './library-capability.guard';
import { LibraryLicenceSeatsController } from './library-licence-seats.controller';
import { LibraryLicenceSeatsService } from './library-licence-seats.service';
import { LibraryResourcesController } from './library-resources.controller';
import { LibraryResourcesService } from './library-resources.service';

/**
 * INV-TENANCY-100 over the real routes: RolesGuard, the capability guard,
 * controllers, validation, services and WHERE evaluation are real. The release
 * gate is opened, authentication and the capability grant source are test
 * doubles and persistence is in memory. A tenant-A actor names a tenant-B user:
 * the answer is the unknown-id answer and nothing is written.
 */
const LICENCE = 'b0000000-0000-4000-8000-000000000010';
const RESOURCE = 'b0000000-0000-4000-8000-000000000011';

function world() {
  const snapshot = requestSnapshotReads({
    tenantId: TENANT,
    roles: [{ role: 'admin', tenant_id: TENANT, organization_id: null }],
  });
  const people = table([
    { id: LOCAL, tenant_id: TENANT, organization_id: SCHOOL },
    { id: SIBLING, tenant_id: TENANT, organization_id: SIBLING_SCHOOL },
    { id: FOREIGN, tenant_id: FOREIGN_TENANT, organization_id: SCHOOL },
  ]);
  const licences = table([
    {
      id: LICENCE,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      concurrency_limit: 5,
      expires_at: new Date('2099-01-01T00:00:00Z'),
    },
  ]);
  const written = jest.fn(async ({ data }: { data: object }) => ({
    id: 'b0000000-0000-4000-8000-0000000000ff',
    ...data,
  }));
  const db = {
    ...snapshot,
    profiles: { ...people, ...snapshot.profiles },
    library_licences: licences,
    library_licence_seats: {
      count: jest.fn(async () => 0),
      create: jest.fn(written),
      findFirst: jest.fn(async () => null),
    },
    library_intents: {
      findFirst: jest.fn(async () => null),
      create: jest.fn(written),
    },
    shared_resources: table([
      {
        id: RESOURCE,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        created_by: LOCAL,
        deleted_at: null,
      },
    ]),
    resource_permissions: {
      findFirst: jest.fn(async () => null),
      create: jest.fn(written),
      update: jest.fn(written),
    },
    audit_logs: { create: jest.fn(written) },
    $queryRaw: jest.fn((...args: unknown[]) =>
      JSON.stringify(args).includes('library_licences')
        ? Promise.resolve([{ id: LICENCE }])
        : snapshot.$queryRaw(),
    ),
    $transaction: async (fn: (tx: unknown) => unknown): Promise<unknown> =>
      fn(db),
  };
  return db;
}

describe('INV-TENANCY-100 library routes look up a named user in the tenant', () => {
  let app: INestApplication;
  let db: ReturnType<typeof world>;

  beforeEach(async () => {
    db = world();
    const module = await Test.createTestingModule({
      controllers: [LibraryLicenceSeatsController, LibraryResourcesController],
      providers: [
        LibraryLicenceSeatsService,
        LibraryResourcesService,
        { provide: PrismaService, useValue: db },
        {
          provide: LIBRARY_CAPABILITY_GRANTS,
          useValue: {
            grantedCapabilities: async () => ['library.licence.write'],
          },
        },
      ],
    })
      .overrideGuard(LibraryReleaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(SupabaseGuard)
      .useValue(authenticate)
      .compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });
  afterEach(async () => app.close());

  const seat = (holder_id: string) =>
    request(app.getHttpServer())
      .post(`/library/licences/${LICENCE}/seats`)
      .send({ holder_id, intent_id: '60000000-0000-4000-8000-000000000010' });

  it.each([
    ['a user of another tenant', FOREIGN],
    ['a user of another school', SIBLING],
  ])('seat grant refuses %s like an unknown id', async (_label, holder) => {
    const named = await seat(holder);
    expect(named.status).toBe(404);
    expect(refusal(named)).toEqual(refusal(await seat(MISSING)));
    expect(db.library_licence_seats.create).not.toHaveBeenCalled();
    expect(db.library_intents.create).not.toHaveBeenCalled();
    expect(db.audit_logs.create).not.toHaveBeenCalled();
  });

  it('seat grant to a user of the licence school is written', async () => {
    expect((await seat(LOCAL)).status).toBe(201);
    expect(db.library_licence_seats.create).toHaveBeenCalledTimes(1);
  });

  const grant = (user_id: string) =>
    request(app.getHttpServer())
      .post('/library/resources/permissions')
      .send({ resource_id: RESOURCE, access_level: 'view', user_id });

  it('resource permission refuses a user of another tenant like an unknown id', async () => {
    const foreign = await grant(FOREIGN);
    expect(foreign.status).toBe(404);
    expect(refusal(foreign)).toEqual(refusal(await grant(MISSING)));
    expect(db.resource_permissions.create).not.toHaveBeenCalled();
    expect(db.resource_permissions.update).not.toHaveBeenCalled();
  });

  it('resource permission for a user of another school of the tenant is written', async () => {
    expect((await grant(SIBLING)).status).toBe(201);
    expect(db.resource_permissions.create).toHaveBeenCalledTimes(1);
  });
});
