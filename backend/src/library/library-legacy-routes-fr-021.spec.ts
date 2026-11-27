import 'reflect-metadata';
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { RequestMethod } from '@nestjs/common';
import {
  MODULE_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { LibraryModule } from './library.module';
import { LibraryCirculationController } from './library-circulation.controller';
import { returnLibraryBook } from './library-return.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import type { LibraryService } from './library.service';
import type { LibraryCirculationService } from './library-circulation.service';

/**
 * FR-021 (BP-LIBRARY-FINE-APPEAL-001, BP-LIBRARY-FINE-ASSESS-001,
 * BP-LIBRARY-RETURN-001, BP-RELEASE-AC-001) and FR-008: the route inventory of
 * every library controller proves the prototype routes are absent or
 * re-pointed. No pay or waive route exists, the legacy borrow refuses and writes
 * nothing, a return writes no fine and no counter, and no library source writes
 * the retired `available_copies` counter.
 */
type Route = {
  controller: string;
  handler: string;
  method: string;
  path: string;
};

function joinPath(base: string, sub: string): string {
  return `/${[base, sub].filter((p) => p && p !== '/').join('/')}`.replace(
    /\/+/g,
    '/',
  );
}

function libraryRoutes(): Route[] {
  const controllers = Reflect.getMetadata(
    MODULE_METADATA.CONTROLLERS,
    LibraryModule,
  ) as Array<new (...args: never[]) => object>;
  const routes: Route[] = [];
  for (const ctor of controllers) {
    const base = String(Reflect.getMetadata(PATH_METADATA, ctor) ?? '');
    for (const handler of Object.getOwnPropertyNames(ctor.prototype)) {
      const fn = (ctor.prototype as Record<string, object>)[handler];
      if (handler === 'constructor' || typeof fn !== 'function') continue;
      if (!Reflect.hasMetadata(METHOD_METADATA, fn)) continue;
      const method = RequestMethod[Reflect.getMetadata(METHOD_METADATA, fn)];
      const sub = Reflect.getMetadata(PATH_METADATA, fn) as string | string[];
      for (const p of Array.isArray(sub) ? sub : [sub]) {
        routes.push({
          controller: ctor.name,
          handler,
          method,
          path: joinPath(base, p),
        });
      }
    }
  }
  return routes;
}

/** Library source files (not specs, not migrations) with comments removed. */
function librarySources(): Array<{ file: string; code: string }> {
  const out: Array<{ file: string; code: string }> = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (
        entry.name.endsWith('.ts') &&
        !entry.name.endsWith('.spec.ts') &&
        !entry.name.endsWith('.spec-helper.ts')
      ) {
        const code = readFileSync(full, 'utf8')
          .replace(/\/\*[\s\S]*?\*\//g, '')
          .replace(/^\s*\/\/.*$/gm, '');
        out.push({ file: full, code });
      }
    }
  };
  walk(__dirname);
  return out;
}

describe('FR-021 route inventory: legacy library routes are absent or re-pointed', () => {
  const routes = libraryRoutes();

  it('FR-021 the inventory walks every library controller and finds the target routes', () => {
    expect(routes.length).toBeGreaterThan(30);
    expect(routes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ method: 'POST', path: '/library/loans' }),
        expect.objectContaining({
          method: 'POST',
          path: '/library/fine-appeals/:id/decision',
        }),
      ]),
    );
  });

  it('FR-021 no pay or waive route exists on any library controller', () => {
    const payOrWaive = routes.filter(
      (r) =>
        /\/(pay|waive)(\/|$)/.test(r.path) || /^(pay|waive)/i.test(r.handler),
    );
    expect(payOrWaive).toEqual([]);
    expect(routes).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: '/library/fines/:id/pay' }),
        expect.objectContaining({ path: '/library/fines/:id/waive' }),
      ]),
    );
  });

  it('FR-021 the only waiver is the appeal decision guarded by library.fine.decide-appeal', () => {
    const decision = routes.find(
      (r) => r.path === '/library/fine-appeals/:id/decision',
    );
    expect(decision).toBeDefined();
    const ctor = (
      Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, LibraryModule) as Array<
        new (...args: never[]) => object
      >
    ).find((c) => c.name === decision?.controller);
    const fn = (ctor?.prototype as Record<string, object>)[
      decision?.handler as string
    ];
    expect(Reflect.getMetadata('library:capability', fn)).toBe(
      'library.fine.decide-appeal',
    );
  });

  it('FR-021 FR-008 POST /library/borrow refuses with LIBRARY_LEGACY_ROUTE_RETIRED (410) and touches no service', () => {
    const borrow = routes.find((r) => r.path === '/library/borrow');
    expect(borrow).toMatchObject({ method: 'POST', handler: 'borrowBook' });

    const touched: string[] = [];
    const tripwire = new Proxy(
      {},
      {
        get: (_t, key) => {
          touched.push(String(key));
          return () => {
            throw new Error(`service touched: ${String(key)}`);
          };
        },
      },
    );
    const controller = new LibraryCirculationController(
      tripwire as LibraryService,
      tripwire as LibraryCirculationService,
    );
    let thrown: unknown;
    try {
      controller.borrowBook();
    } catch (err) {
      thrown = err;
    }
    expect(thrown).toBeInstanceOf(DomainException);
    expect((thrown as DomainException).code).toBe(
      ErrorCode.LIBRARY_LEGACY_ROUTE_RETIRED,
    );
    expect((thrown as DomainException).getStatus()).toBe(410);
    expect(touched).toEqual([]);
  });

  it('FR-021 FR-008 a book-bound legacy return writes no fine and no available_copies counter', async () => {
    const loan: Record<string, unknown> = {
      id: 'loan-fr021-legacy',
      tenant_id: 'tenant-fr021',
      book_id: 'book-fr021',
      copy_id: null,
      returned_date: null,
      due_date: new Date('2026-01-01'),
      fine_amount: '0.00',
    };
    const facts: unknown[] = [];
    // No library_fines, no library_books and no $executeRaw delegate: a return
    // that tried to fine or to move a counter would throw instead of passing.
    const tx = {
      library_borrowings: {
        findFirst: jest.fn(async () => ({
          ...loan,
          library_books: { organization_id: 'org-fr021' },
          library_copies: null,
        })),
        updateMany: jest.fn(async ({ data }: { data: object }) => {
          Object.assign(loan, data);
          return { count: 1 };
        }),
      },
      library_return_facts: {
        create: jest.fn(async ({ data }: { data: unknown }) => {
          facts.push(data);
          return data;
        }),
        findFirst: jest.fn(async () => null),
      },
      audit_logs: { create: jest.fn(async () => ({})) },
    };
    const prisma = {
      tenants: { findUnique: jest.fn(async () => ({ timezone: 'UTC' })) },
      $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
    };

    const result = await returnLibraryBook(
      prisma as unknown as PrismaService,
      'loan-fr021-legacy',
      'tenant-fr021',
      { tenantWide: false, organizationIds: ['org-fr021'] },
      'librarian-fr021',
    );

    expect(result).not.toHaveProperty('fine_amount');
    expect(loan.returned_date).not.toBeNull();
    expect(facts).toHaveLength(1);
    expect(Object.keys(tx)).not.toContain('library_fines');
  });

  it('FR-008 no library source outside migrations writes or filters on available_copies', () => {
    const offenders = librarySources()
      .filter(({ code }) =>
        /SET\s+available_copies|available_copies\s*[:=]|DAILY_OVERDUE_FINE/i.test(
          code,
        ),
      )
      .map(({ file }) => file);
    expect(offenders).toEqual([]);
  });

  it('FR-021 no library source keeps the removed pay/waive transitions', () => {
    const offenders = librarySources()
      .filter(({ code }) =>
        /markLibraryFine(Paid|Waived)|WaiveFineDto|allocateLibraryBookCopy/.test(
          code,
        ),
      )
      .map(({ file }) => file);
    expect(offenders).toEqual([]);
  });

  it('BP-LIBRARY-FINE-APPEAL-001 BP-LIBRARY-FINE-ASSESS-001 BP-LIBRARY-RETURN-001 BP-RELEASE-AC-001 FR-021 the pay and waive routes are gone, the decision route is the capability-guarded waiver, a return of an overdue loan creates no fine, and no legacy source keeps the auto-fine or counter write', async () => {
    const fineRoutes = routes
      .filter((r) => r.path.startsWith('/library/fine'))
      .map((r) => `${r.method} ${r.path}`)
      .sort();
    expect(fineRoutes).toEqual([
      'GET /library/fine-appeals',
      'GET /library/fines',
      'GET /library/fines/obligations',
      'POST /library/fine-appeals/:id/decision',
      'POST /library/fine-policies',
      'POST /library/fines',
      'POST /library/fines/:id/appeals',
    ]);

    const controllers = Reflect.getMetadata(
      MODULE_METADATA.CONTROLLERS,
      LibraryModule,
    ) as Array<new (...args: never[]) => object>;
    const capabilityRoutes = controllers.flatMap((ctor) =>
      Object.getOwnPropertyNames(ctor.prototype)
        .filter((name) => name !== 'constructor')
        .map((name) => ({
          name,
          capability: Reflect.getMetadata(
            'library:capability',
            (ctor.prototype as Record<string, object>)[name],
          ) as string | undefined,
        }))
        .filter((r) => r.capability === 'library.fine.decide-appeal'),
    );
    expect(capabilityRoutes).toHaveLength(1);

    const loan: Record<string, unknown> = {
      id: 'loan-fr021-final',
      tenant_id: 'tenant-fr021',
      book_id: 'book-fr021',
      copy_id: null,
      returned_date: null,
      due_date: new Date('2020-01-01'),
    };
    const tx = {
      library_borrowings: {
        findFirst: jest.fn(async () => ({
          ...loan,
          library_books: { organization_id: 'org-fr021' },
          library_copies: null,
        })),
        updateMany: jest.fn(async () => ({ count: 1 })),
      },
      library_return_facts: { create: jest.fn(async () => ({})) },
      audit_logs: { create: jest.fn(async () => ({})) },
    };
    const prisma = {
      tenants: { findUnique: jest.fn(async () => ({ timezone: 'UTC' })) },
      $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
    };
    const result = await returnLibraryBook(
      prisma as unknown as PrismaService,
      'loan-fr021-final',
      'tenant-fr021',
      { tenantWide: false, organizationIds: ['org-fr021'] },
      'librarian-fr021',
    );
    // An overdue return closes the loan and touches no fine, ledger or counter.
    expect(result.returned_date).toBeDefined();
    expect(Object.keys(tx).sort()).toEqual([
      'audit_logs',
      'library_borrowings',
      'library_return_facts',
    ]);
    expect(
      librarySources().filter(({ code }) =>
        /DAILY_OVERDUE_FINE|SET\s+available_copies|markLibraryFine(Paid|Waived)/.test(
          code,
        ),
      ),
    ).toEqual([]);
  });
});
