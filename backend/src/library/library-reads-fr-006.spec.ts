import 'reflect-metadata';
import {
  ExecutionContext,
  INestApplication,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { LibraryCapability } from '../common/capabilities/library.capabilities';
import type { PrismaService } from '../prisma/prisma.service';
import { LibraryReleaseGuard } from './library-release-gate.guard';
import { LIBRARY_CAPABILITY_GRANTS } from './library-capability.guard';
import { LibraryCustodyReadsController } from './library-custody-reads.controller';
import { LibraryFineReadsController } from './library-fine-reads.controller';
import { LibraryReadsService } from './library-reads.service';

/**
 * FR-006 read routes for the library screens: keyset pages (1..100, default 25)
 * behind the release gate and a capability of the matching write row, with the
 * tenant and the one leaf school taken from the verified principal and
 * predicated on every query. Another school's id is the uniform 404.
 */
const TENANT = 'a6000000-0000-4000-8000-000000000001';
const SCHOOL = 'b6000000-0000-4000-8000-000000000001';
const ACTOR = 'c6000000-0000-4000-8000-000000000001';
const ID = 'd6000000-0000-4000-8000-000000000001';

interface ReadRoute {
  path: string;
  handler: keyof LibraryReadsService;
  anyOf: LibraryCapability[];
}

const READS: ReadRoute[] = [
  {
    path: `/library/copies/${ID}/custody`,
    handler: 'copyCustody',
    anyOf: ['library.copy.write'],
  },
  {
    path: '/library/losses',
    handler: 'losses',
    anyOf: ['library.loss.record', 'library.loss.review'],
  },
  {
    path: `/library/losses/${ID}`,
    handler: 'loss',
    anyOf: ['library.loss.record', 'library.loss.review'],
  },
  {
    path: '/library/reservations/allocations',
    handler: 'allocations',
    anyOf: ['library.reserve'],
  },
  {
    path: `/library/loans?copy_id=${ID}&open=true`,
    handler: 'deskLoans',
    anyOf: ['library.loan.commit', 'library.return.record'],
  },
  {
    path: '/library/fines/obligations',
    handler: 'fineObligations',
    anyOf: ['library.fine.assess', 'library.fine.decide-appeal'],
  },
  {
    path: '/library/fine-appeals',
    handler: 'fineAppeals',
    anyOf: ['library.fine.assess', 'library.fine.decide-appeal'],
  },
];

const PAGE = {
  data: [],
  meta: { total: 0, limit: 25, hasMore: false, nextCursor: null },
};

async function buildApp(released: boolean, granted: () => LibraryCapability[]) {
  const service: Record<string, jest.Mock> = {};
  for (const r of READS) service[r.handler] = jest.fn().mockResolvedValue(PAGE);
  let builder = Test.createTestingModule({
    controllers: [LibraryCustodyReadsController, LibraryFineReadsController],
    providers: [
      { provide: LibraryReadsService, useValue: service },
      {
        provide: LIBRARY_CAPABILITY_GRANTS,
        useValue: { grantedCapabilities: async () => granted() },
      },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(context: ExecutionContext) {
        context.switchToHttp().getRequest().user = {
          sub: ACTOR,
          tenant_id: TENANT,
        };
        return true;
      },
    })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true });
  if (released) {
    builder = builder
      .overrideGuard(LibraryReleaseGuard)
      .useValue({ canActivate: () => true });
  }
  const app: INestApplication = (
    await builder.compile()
  ).createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
  return { app, service };
}

describe('FR-006 library read routes: release gate and capability', () => {
  it.each(READS)(
    'FR-006 $path is 404 LIBRARY_NOT_RELEASED while no row is released',
    async (route) => {
      const { app, service } = await buildApp(false, () => [...route.anyOf]);
      const res = await request(app.getHttpServer()).get(route.path);
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('LIBRARY_NOT_RELEASED');
      expect(service[route.handler]).not.toHaveBeenCalled();
      await app.close();
    },
  );

  it.each(READS)(
    'FR-006 $path is 403 LIBRARY_CAPABILITY_REQUIRED with no grant, whatever the role',
    async (route) => {
      const { app, service } = await buildApp(true, () => [
        'library.catalogue.write',
      ]);
      const res = await request(app.getHttpServer()).get(route.path);
      expect(res.status).toBe(403);
      expect(res.body.code).toBe('LIBRARY_CAPABILITY_REQUIRED');
      expect(service[route.handler]).not.toHaveBeenCalled();
      await app.close();
    },
  );

  it.each(READS.flatMap((r) => r.anyOf.map((cap) => ({ ...r, cap }))))(
    'FR-006 $path is admitted by $cap and takes tenant and actor from the session',
    async (route) => {
      const { app, service } = await buildApp(true, () => [route.cap]);
      const res = await request(app.getHttpServer()).get(route.path);
      expect(res.status).toBe(200);
      const args = service[route.handler].mock.calls[0];
      expect(args.slice(-2)).toEqual([TENANT, ACTOR]);
      await app.close();
    },
  );

  it('FR-006 a page limit outside 1..100 or an unknown filter is 400 before the service', async () => {
    const { app, service } = await buildApp(true, () => [
      'library.loss.record',
      'library.fine.assess',
    ]);
    for (const path of [
      '/library/losses?limit=101',
      '/library/losses?limit=0',
      '/library/fines/obligations?limit=abc',
      '/library/losses?tenant_id=x',
      '/library/fine-appeals?status=waived',
    ]) {
      const res = await request(app.getHttpServer()).get(path);
      expect({ path, status: res.status }).toEqual({ path, status: 400 });
    }
    expect(service.losses).not.toHaveBeenCalled();
    expect(service.fineObligations).not.toHaveBeenCalled();
    expect(service.fineAppeals).not.toHaveBeenCalled();
    await app.close();
  });

  it('FR-006 the desk loan filter parses open=true into a boolean', async () => {
    const { app, service } = await buildApp(true, () => [
      'library.return.record',
    ]);
    await request(app.getHttpServer()).get(
      `/library/loans?copy_id=${ID}&open=true`,
    );
    expect(service.deskLoans.mock.calls[0][0]).toMatchObject({
      copy_id: ID,
      open: true,
    });
    await app.close();
  });
});

/** Prisma stub: the actor is a librarian of SCHOOL only. */
function prismaFor(extra: Record<string, unknown>) {
  return {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'librarian', organization_id: SCHOOL }]),
    },
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: SCHOOL }) },
    ...extra,
  } as unknown as PrismaService;
}

const page = () => ({
  findMany: jest.fn().mockResolvedValue([]),
  count: jest.fn().mockResolvedValue(0),
  findFirst: jest.fn().mockResolvedValue(null),
});

describe('FR-006 library read routes: tenant and school predicates, 404 and page size', () => {
  it('FR-006 every read predicates the tenant and the leaf school', async () => {
    const custody = page();
    const losses = page();
    const reservations = page();
    const borrowings = page();
    const obligations = page();
    const appeals = page();
    const copies = page();
    copies.findFirst.mockResolvedValue({ id: ID });
    const prisma = prismaFor({
      library_copies: copies,
      library_copy_custody: custody,
      library_loss_facts: losses,
      library_reservations: reservations,
      library_borrowings: borrowings,
      library_fine_obligations: obligations,
      library_fine_appeals: appeals,
    });
    const svc = new LibraryReadsService(prisma);
    await svc.copyCustody(ID, {}, TENANT, ACTOR);
    await svc.losses({}, TENANT, ACTOR);
    await svc.allocations({}, TENANT, ACTOR);
    await svc.deskLoans({ copy_id: ID, open: true }, TENANT, ACTOR);
    await svc.fineObligations({}, TENANT, ACTOR);
    await svc.fineAppeals({}, TENANT, ACTOR);

    expect(copies.findFirst.mock.calls[0][0].where).toEqual({
      id: ID,
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    expect(custody.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      copy_id: ID,
      library_copies: { is: { organization_id: SCHOOL } },
    });
    for (const delegate of [losses, reservations, obligations, appeals]) {
      expect(delegate.findMany.mock.calls[0][0].where).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
      });
      expect(delegate.count.mock.calls[0][0].where).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
      });
    }
    expect(borrowings.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      copy_id: ID,
      returned_date: null,
      library_copies: { is: { organization_id: SCHOOL } },
    });
  });

  it('FR-006 a copy or a loss of another school reads as the uniform 404 and lists nothing', async () => {
    const custody = page();
    const losses = page();
    const prisma = prismaFor({
      library_copies: page(),
      library_copy_custody: custody,
      library_loss_facts: losses,
    });
    const svc = new LibraryReadsService(prisma);
    await expect(svc.copyCustody(ID, {}, TENANT, ACTOR)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(custody.findMany).not.toHaveBeenCalled();
    await expect(svc.loss(ID, TENANT, ACTOR)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(losses.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      loss_id: ID,
    });
  });

  it('FR-006 pages default to 25 and never read more than 100 (+1 look-ahead)', async () => {
    const reservations = page();
    const svc = new LibraryReadsService(
      prismaFor({ library_reservations: reservations }),
    );
    await svc.allocations({}, TENANT, ACTOR);
    await svc.allocations({ limit: 100 }, TENANT, ACTOR);
    await svc.allocations({ limit: 100000 }, TENANT, ACTOR);
    expect(reservations.findMany.mock.calls.map(([a]) => a.take)).toEqual([
      26, 101, 101,
    ]);
  });

  it('FR-006 an obligation shows its exact amount, currency, policy version and remaining headroom, never a sum', async () => {
    const obligations = page();
    obligations.findMany.mockResolvedValue([
      {
        id: 'ob-1',
        fine_id: 'fine-1',
        source_kind: 'loan',
        source_id: 'loan-1',
        amount_minor: BigInt(1250),
        currency: 'KES',
        policy_version_id: 'pv-1',
        created_at: new Date('2026-11-01T00:00:00Z'),
        library_fine_policy_versions: {
          version: 3,
          max_amount_per_source: new Prisma.Decimal('50.00'),
        },
        library_fines: { status: 'pending' },
      },
    ]);
    obligations.count.mockResolvedValue(1);
    const groupBy = jest
      .fn()
      .mockResolvedValue([
        {
          source_kind: 'loan',
          source_id: 'loan-1',
          _sum: { amount: new Prisma.Decimal('12.50') },
        },
      ]);
    const svc = new LibraryReadsService(
      prismaFor({
        library_fine_obligations: obligations,
        library_fines: { groupBy },
      }),
    );
    const out = await svc.fineObligations({}, TENANT, ACTOR);
    expect(out.data).toEqual([
      expect.objectContaining({
        amount: '12.50',
        currency: 'KES',
        policy_version: 3,
        remaining_headroom: '37.50',
        fine_status: 'pending',
      }),
    ]);
    expect(out).not.toHaveProperty('total_amount');
    expect(groupBy.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      library_fine_obligations: { is: { organization_id: SCHOOL } },
    });
  });

  it('FR-006 an appeal carries the window end from its bound policy version', async () => {
    const appeals = page();
    appeals.findMany.mockResolvedValue([
      {
        id: 'ap-1',
        fine_id: 'fine-1',
        filed_by: 'student-1',
        filed_on: new Date('2026-11-03T00:00:00Z'),
        timely: true,
        reason: 'Returned on time',
        disputed_amount: new Prisma.Decimal('12.5'),
        status: 'open',
        decided_by: null,
        decided_on: null,
        decision_reason: null,
        created_at: new Date('2026-11-03T08:00:00Z'),
        library_fines: {
          currency: 'GHS',
          assessed_on: new Date('2026-11-01T00:00:00Z'),
          library_fine_policy_versions: { version: 2, appeal_window_days: 14 },
        },
      },
    ]);
    const svc = new LibraryReadsService(
      prismaFor({ library_fine_appeals: appeals }),
    );
    const out = await svc.fineAppeals({}, TENANT, ACTOR);
    expect(out.data[0]).toMatchObject({
      disputed_amount: '12.50',
      currency: 'GHS',
      appeal_window_ends_on: '2026-11-15',
      policy_version: 2,
      filed_on: '2026-11-03',
    });
  });
});
