import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import {
  GUARDS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { LibraryModule } from './library.module';
import { PrismaService } from '../prisma/prisma.service';
import { LibraryService } from './library.service';
import { LibraryReturnController } from './library-return.controller';
import {
  LibraryReleaseGuard,
  isLibraryFamilyReleased,
  LIBRARY_RELEASE_ENABLED_ROWS,
} from './library-release-gate.guard';
import { LIBRARY_ROUTE_GUARDS } from './library-route-guards';

/**
 * FR-005 / BP-RELEASE-AC-001: no library requirement is named by an approved
 * release profile (FIRST_SCHOOL_PORTAL_V1 lists none), so every library route
 * must have no reachable success path, and the route inventory is pinned so a
 * newly added library route cannot slip in unguarded.
 */
describe('FR-005 library routes absent without a released profile row', () => {
  const HTTP_METHODS: Record<number, string> = {
    0: 'GET',
    1: 'POST',
    2: 'PUT',
    3: 'DELETE',
    4: 'PATCH',
  };

  function routeInventory(ctor: new (...args: never[]) => object) {
    const proto = ctor.prototype as Record<string, unknown>;
    const base = Reflect.getMetadata(PATH_METADATA, ctor) as string | string[];
    const prefix = Array.isArray(base) ? base[0] : base;
    return Object.getOwnPropertyNames(proto)
      .filter((name) => name !== 'constructor')
      .filter((name) =>
        Reflect.hasMetadata(METHOD_METADATA, proto[name] as object),
      )
      .map((name) => {
        const handler = proto[name] as object;
        const method =
          HTTP_METHODS[Reflect.getMetadata(METHOD_METADATA, handler) as number];
        const path = Reflect.getMetadata(PATH_METADATA, handler) as string;
        const full = [prefix, path].filter(Boolean).join('/');
        return `${method} /${full}`.replace(/\/+/g, '/').replace(/\/$/, '');
      });
  }

  it('the FR-005 release list enables no library row and the family is not released', () => {
    expect(LIBRARY_RELEASE_ENABLED_ROWS).toEqual([]);
    expect(isLibraryFamilyReleased()).toBe(false);
    expect(isLibraryFamilyReleased(['BP-LIBRARY-RETURN-001'])).toBe(true);
  });

  it('every library controller runs LibraryReleaseGuard first, ahead of auth and roles', () => {
    const controllers = Reflect.getMetadata(
      'controllers',
      LibraryModule,
    ) as Array<new (...args: never[]) => object>;
    expect(controllers.length).toBeGreaterThan(0);
    for (const ctor of controllers) {
      const guards = Reflect.getMetadata(GUARDS_METADATA, ctor) as unknown[];
      expect({ controller: ctor.name, first: guards[0] }).toEqual({
        controller: ctor.name,
        first: LibraryReleaseGuard,
      });
      expect(guards).toEqual([...LIBRARY_ROUTE_GUARDS]);
    }
  });

  it('pins the library route inventory so every route is covered by the gate', () => {
    const controllers = Reflect.getMetadata(
      'controllers',
      LibraryModule,
    ) as Array<new (...args: never[]) => object>;
    const inventory = controllers
      .flatMap((ctor) => routeInventory(ctor))
      .sort();
    expect(inventory).toEqual(
      [
        'GET /library/books',
        'POST /library/books',
        'GET /library/books/:id',
        'PATCH /library/books/:id',
        'DELETE /library/books/:id',
        'GET /library/stats',
        'POST /library/borrow',
        'GET /library/borrowings',
        'POST /library/reservations',
        'DELETE /library/reservations/:id',
        'GET /library/reservations',
        'GET /library/fines',
        // FR-021: POST /library/fines/:id/pay and /waive are removed (payment is
        // a finance-ledger fact; a waiver is an appeal decision).
        'POST /library/return/:borrowingId',
        'GET /library/borrowings/student/:studentId',
        'GET /library/resources',
        'POST /library/resources',
        'POST /library/resources/permissions',
        'POST /library/resources/:resourceId/publish',
        'POST /library/resources/:resourceId/usage',
        // US-23.1 / BP-LIBRARY-CATALOGUE-001: title routes, gated like every library route.
        'GET /library/titles',
        'POST /library/titles',
        'GET /library/titles/:id',
        'PATCH /library/titles/:id',
        // US-23.2 / BP-LIBRARY-COPY-REGISTER-001: copy routes, gated like every library route.
        'GET /library/copies',
        'POST /library/copies',
        'POST /library/copies/:id/retire',
        // FR-017 / BP-LIBRARY-LOAN-001: the copy-bound loan commit, gated like every library route.
        'POST /library/loans',
        // US-23.3 / BP-LIBRARY-LICENCE-REGISTER-001: licence routes, gated like every library route.
        'GET /library/licences',
        'POST /library/licences',
        'PATCH /library/licences/:id',
        'POST /library/licences/:id/seats',
        'POST /library/licences/seats/:seatId/release',
        // US-23.7 / BP-LIBRARY-LOSS-001 and BP-LIBRARY-LOSS-CORRECTION-001: loss routes, gated like every library route.
        'POST /library/losses',
        'POST /library/losses/:id/review',
        'POST /library/losses/:id/corrections',
        // US-23.4 / BP-LIBRARY-RESERVE-001: allocation reservation routes, gated like every library route.
        'POST /library/allocation-reservations',
        'POST /library/allocation-reservations/:id/cancel',
        'POST /library/allocation-reservations/policies',
        // FR-014 / FR-015 / US-23.8: fine policy, assessment, appeal and decision routes, gated like every library route.
        'POST /library/fine-policies',
        'POST /library/fines',
        'POST /library/fines/:id/appeals',
        'POST /library/fine-appeals/:id/decision',
        // FR-006: scoped cursor read routes for custody, losses, fines, appeals
        // and desk lookups, gated like every library route.
        'GET /library/copies/:id/custody',
        'GET /library/fine-appeals',
        'GET /library/fines/obligations',
        'GET /library/loans',
        'GET /library/losses',
        'GET /library/losses/:id',
        'GET /library/reservations/allocations',
      ].sort(),
    );
  });

  it('the guard denies with 404 LIBRARY_NOT_RELEASED and no identifiers', () => {
    const guard = new LibraryReleaseGuard();
    let thrown: unknown;
    try {
      guard.canActivate();
    } catch (err) {
      thrown = err;
    }
    expect(thrown).toBeDefined();
    const body = (thrown as { getResponse(): unknown }).getResponse();
    expect(body).toEqual({
      statusCode: 404,
      code: 'LIBRARY_NOT_RELEASED',
      message: 'Not found',
    });
  });

  describe('over HTTP', () => {
    let app: INestApplication;
    const libraryService = { returnBook: jest.fn() };

    beforeAll(async () => {
      const moduleRef = await Test.createTestingModule({
        controllers: [LibraryReturnController],
        providers: [
          { provide: LibraryService, useValue: libraryService },
          { provide: PrismaService, useValue: {} },
        ],
      }).compile();
      app = moduleRef.createNestApplication();
      await app.init();
    });

    afterAll(async () => {
      await app?.close();
    });

    it('feature 23 BP-RELEASE-AC-001 FR-005 an installed route, an ADMIN role label and a client enable flag never reach the service on any gated controller', async () => {
      const res = await request(app.getHttpServer())
        .post('/library/return/11111111-1111-4111-8111-111111111111')
        .set('Authorization', 'Bearer not-a-real-token')
        .set('X-Library-Enabled', 'true')
        .set('X-Role', 'ADMIN')
        .send({ role: 'ADMIN', library_enabled: true, released: true });
      expect(res.status).toBe(404);
      expect(res.body).toEqual({
        statusCode: 404,
        code: 'LIBRARY_NOT_RELEASED',
        message: 'Not found',
      });
      expect(libraryService.returnBook).not.toHaveBeenCalled();

      const controllers = Reflect.getMetadata(
        'controllers',
        LibraryModule,
      ) as Array<new (...args: never[]) => object>;
      for (const ctor of controllers) {
        const gate = (
          Reflect.getMetadata(GUARDS_METADATA, ctor) as Array<
            new () => { canActivate: (ctx: unknown) => boolean }
          >
        )[0];
        const context = {
          switchToHttp: () => ({
            getRequest: () => ({
              headers: { 'x-library-enabled': 'true', 'x-role': 'ADMIN' },
              user: { role: 'ADMIN' },
              body: { library_enabled: true },
            }),
          }),
        };
        expect({
          controller: ctor.name,
          denied: (() => {
            try {
              return new gate().canActivate(context);
            } catch (err) {
              return (err as { getResponse(): { code: string } }).getResponse()
                .code;
            }
          })(),
        }).toEqual({
          controller: ctor.name,
          denied: 'LIBRARY_NOT_RELEASED',
        });
      }
    });

    it('POST /library/return/:id is absent for an authenticated librarian and never reaches the service', async () => {
      const res = await request(app.getHttpServer())
        .post('/library/return/11111111-1111-4111-8111-111111111111')
        .set('Authorization', 'Bearer not-a-real-token')
        .send({});
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('LIBRARY_NOT_RELEASED');
      expect(JSON.stringify(res.body)).not.toMatch(/11111111|token/);
      expect(libraryService.returnBook).not.toHaveBeenCalled();
    });
  });
});
