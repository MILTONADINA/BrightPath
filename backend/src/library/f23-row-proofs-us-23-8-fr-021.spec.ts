/**
 * Feature 23 row proofs for the two rows of features/feature-23-library.md
 * this job owns:
 *
 *   US-23.8 — BP-LIBRARY-FINE-ASSESS-001 (FR-015) and
 *             BP-LIBRARY-FINE-APPEAL-001 (FR-014)
 *   FR-021   — BP-LIBRARY-FINE-APPEAL-001, BP-LIBRARY-FINE-ASSESS-001,
 *             BP-LIBRARY-RETURN-001, BP-RELEASE-AC-001
 *
 * Only the Prisma boundary and the HTTP/controller boundary are faked; the
 * fine policy, assessment, appeal, return helpers, controllers and guards run
 * for real (row-proof skill: asserting on a mock of the code under test
 * proves nothing).
 */
import 'reflect-metadata';
import {
  ForbiddenException,
  NotFoundException,
  RequestMethod,
} from '@nestjs/common';
import {
  METHOD_METADATA,
  MODULE_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { LibraryModule } from './library.module';
import { LibraryFineAppealsService } from './library-fine-appeals.service';
import { LibraryCirculationController } from './library-circulation.controller';
import { LibraryReleaseGuard } from './library-release-gate.guard';
import { returnLibraryBook } from './library-return.helper';
import type { LibraryService } from './library.service';
import type { LibraryCirculationService } from './library-circulation.service';
import {
  ASSESSOR,
  LIBRARIAN,
  LOAN,
  LOSS,
  REVIEWER,
  SCHOOL,
  TENANT,
  buildFineDb,
  localDayOffset,
} from './library-fine-test-db.spec-helper';

const ASSESS_INTENT = '8c000000-0000-4000-8000-00000000f201';
const ASSESS_INTENT_B = '8c000000-0000-4000-8000-00000000f202';
const FILE_INTENT = '8c000000-0000-4000-8000-00000000f203';
const DECIDE_INTENT = '8c000000-0000-4000-8000-00000000f204';
const DECIDE_INTENT_B = '8c000000-0000-4000-8000-00000000f205';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

async function fineService() {
  const fake = buildFineDb();
  const moduleRef: TestingModule = await Test.createTestingModule({
    providers: [
      LibraryFineAppealsService,
      { provide: PrismaService, useValue: fake.db },
    ],
  }).compile();
  return { fake, service: moduleRef.get(LibraryFineAppealsService) };
}

async function refusal(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => undefined,
    (err: unknown) => err,
  );
}

function codeOf(err: unknown): unknown {
  if (!(err instanceof DomainException)) return undefined;
  return (err.getResponse() as { code: string }).code;
}

/** Assesses a fine under the published policy, optionally backdated. */
async function assessFine(
  service: LibraryFineAppealsService,
  fake: ReturnType<typeof buildFineDb>,
  amount: string,
  assessedDaysAgo = 0,
  intentId = ASSESS_INTENT,
) {
  const fine = await service.assess(
    { loan_id: LOAN, amount, currency: 'KES', intent_id: intentId },
    TENANT,
    ASSESSOR,
  );
  if (assessedDaysAgo > 0) {
    const row = fake.fines.find((r) => r.id === fine.id);
    if (row) row.assessed_on = localDayOffset(assessedDaysAgo);
  }
  return fine;
}

describe('US-23.8 library fine assessment and appeal under approved policy', () => {
  it('BP-LIBRARY-FINE-ASSESS-001 US-23.8 an assessment under the published policy binds currency, policy version, eligible source and remaining headroom, appends one exact-money obligation and mutates no loss record or loan', async () => {
    const { fake, service } = await fineService();
    const lossBefore = JSON.stringify(fake.lossFacts);
    const loanBefore = JSON.stringify(fake.loans);

    const fine = await service.assess(
      {
        loss_id: LOSS,
        amount: '60.00',
        currency: 'KES',
        intent_id: ASSESS_INTENT,
      },
      TENANT,
      ASSESSOR,
    );
    expect(fine).toMatchObject({
      status: 'pending',
      currency: 'KES',
      policy_version_id: fake.policies[0].id,
      source_kind: 'loss',
      source_id: LOSS,
      student_id: 'student-us238',
    });
    expect(fake.fines).toHaveLength(1);
    expect(fake.obligations).toHaveLength(1);
    expect(fake.obligations[0]).toMatchObject({
      tenant_id: TENANT,
      source_kind: 'loss',
      source_id: LOSS,
      amount_minor: 6000n,
      currency: 'KES',
      policy_version_id: fake.policies[0].id,
    });
    // The recorded loss and the open loan are untouched by the assessment.
    expect(JSON.stringify(fake.lossFacts)).toBe(lossBefore);
    expect(JSON.stringify(fake.loans)).toBe(loanBefore);

    // Remaining headroom of the same source is exact minor units: 100.00 - 60.00.
    const over = await refusal(
      service.assess(
        {
          loss_id: LOSS,
          amount: '40.01',
          currency: 'KES',
          intent_id: ASSESS_INTENT_B,
        },
        TENANT,
        ASSESSOR,
      ),
    );
    expect((over as DomainException).getStatus()).toBe(422);
    expect((over as DomainException).getResponse()).toMatchObject({
      code: ErrorCode.LIBRARY_FINE_HEADROOM_EXCEEDED,
      details: { remaining: '40.00' },
    });
    expect(fake.fines).toHaveLength(1);
    expect(fake.obligations).toHaveLength(1);
  });

  it('BP-LIBRARY-FINE-ASSESS-001 US-23.8 with no approved policy version the assessment is refused 422 and writes no fine, no obligation and no loss or loan change', async () => {
    const { fake, service } = await fineService();
    const lossBefore = JSON.stringify(fake.lossFacts);
    const loanBefore = JSON.stringify(fake.loans);
    fake.policies.splice(0);

    const err = await refusal(
      service.assess(
        {
          loss_id: LOSS,
          amount: '10.00',
          currency: 'KES',
          intent_id: ASSESS_INTENT,
        },
        TENANT,
        ASSESSOR,
      ),
    );
    expect(err).toBeInstanceOf(DomainException);
    expect((err as DomainException).getStatus()).toBe(422);
    expect(codeOf(err)).toBe(ErrorCode.LIBRARY_FINE_POLICY_NOT_PUBLISHED);
    expect(fake.fines).toHaveLength(0);
    expect(fake.obligations).toHaveLength(0);
    expect(JSON.stringify(fake.lossFacts)).toBe(lossBefore);
    expect(JSON.stringify(fake.loans)).toBe(loanBefore);
  });

  it('BP-LIBRARY-FINE-APPEAL-001 US-23.8 a timely appeal preserves the disputed value as non-collectable under the bound policy and a reversal by a distinct reviewer appends one compensating correction', async () => {
    const { fake, service } = await fineService();
    const fine = await assessFine(service, fake, '40.00', 13);

    const appeal = await service.fileAppeal(
      fine.id,
      { reason: 'Book was returned on time', intent_id: FILE_INTENT },
      TENANT,
      LIBRARIAN,
    );
    expect(appeal).toMatchObject({
      timely: true,
      disputed_amount: new Prisma.Decimal('40.00'),
    });
    expect(fake.fines[0]).toMatchObject({
      status: 'disputed',
      amount: new Prisma.Decimal('40.00'),
      policy_version_id: fake.policies[0].id,
    });

    await service.decideAppeal(
      appeal.id,
      {
        outcome: 'reversed',
        reason: 'Not chargeable',
        intent_id: DECIDE_INTENT,
      },
      TENANT,
      REVIEWER,
    );

    expect(fake.appeals[0]).toMatchObject({
      status: 'reversed',
      timely: true,
      decided_by: REVIEWER,
      decision_reason: 'Not chargeable',
      disputed_amount: new Prisma.Decimal('40.00'),
    });
    // The original obligation fact survives; the reversal appends its negative.
    expect(fake.obligations).toHaveLength(1);
    expect(fake.obligations[0]).toMatchObject({
      amount_minor: 4000n,
      currency: 'KES',
    });
    expect(fake.corrections).toHaveLength(1);
    expect(fake.corrections[0]).toMatchObject({
      tenant_id: TENANT,
      obligation_id: fake.obligations[0].id,
      appeal_id: appeal.id,
      kind: 'reversal',
      amount_minor: -4000n,
      currency: 'KES',
      reason: 'Not chargeable',
      created_by: REVIEWER,
    });
    expect(fake.fines[0]).toMatchObject({
      status: 'reversed',
      amount: new Prisma.Decimal('40.00'),
    });
  });

  it('BP-LIBRARY-FINE-APPEAL-001 US-23.8 the assessor and the appellant are refused as appeal deciders and a late appeal under the policy refuse rule is refused with nothing written', async () => {
    const { fake, service } = await fineService();

    // Late: the window comes from the bound policy version (14 days), not code.
    const late = await assessFine(service, fake, '40.00', 30);
    const lateErr = await refusal(
      service.fileAppeal(
        late.id,
        { reason: 'late', intent_id: FILE_INTENT },
        TENANT,
        LIBRARIAN,
      ),
    );
    expect(codeOf(lateErr)).toBe(ErrorCode.LIBRARY_APPEAL_WINDOW_CLOSED);
    expect((lateErr as DomainException).getStatus()).toBe(422);
    expect(fake.appeals).toHaveLength(0);
    expect(fake.fines[0]).toMatchObject({ status: 'pending' });

    // Timely appeal, then two refusals: the assessor and the appellant decide.
    const timely = await assessFine(service, fake, '40.00', 1, ASSESS_INTENT_B);
    const appeal = await service.fileAppeal(
      timely.id,
      { reason: 'dispute', intent_id: DECIDE_INTENT },
      TENANT,
      LIBRARIAN,
    );
    await expect(
      service.decideAppeal(
        appeal.id,
        { outcome: 'reversed', reason: 'self review', intent_id: FILE_INTENT },
        TENANT,
        ASSESSOR,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.decideAppeal(
        appeal.id,
        {
          outcome: 'reversed',
          reason: 'appellant self review',
          intent_id: DECIDE_INTENT_B,
        },
        TENANT,
        LIBRARIAN,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(fake.appeals[0]).toMatchObject({ status: 'open' });
    expect(fake.fines[1]).toMatchObject({ status: 'disputed' });
    expect(fake.corrections).toHaveLength(0);
  });
});

describe('FR-021 legacy prototype routes are absent or re-pointed', () => {
  type Route = {
    controller: string;
    handler: string;
    method: string;
    path: string;
  };

  function libraryControllers() {
    return Reflect.getMetadata(
      MODULE_METADATA.CONTROLLERS,
      LibraryModule,
    ) as Array<new (...args: never[]) => object>;
  }

  function libraryRoutes(): Route[] {
    const routes: Route[] = [];
    for (const ctor of libraryControllers()) {
      const base = String(Reflect.getMetadata(PATH_METADATA, ctor) ?? '');
      for (const handler of Object.getOwnPropertyNames(ctor.prototype)) {
        const fn = (ctor.prototype as Record<string, object>)[handler];
        if (handler === 'constructor' || typeof fn !== 'function') continue;
        if (!Reflect.hasMetadata(METHOD_METADATA, fn)) continue;
        const method = RequestMethod[Reflect.getMetadata(METHOD_METADATA, fn)];
        const sub = Reflect.getMetadata(PATH_METADATA, fn) as string | string[];
        for (const p of Array.isArray(sub) ? sub : [sub]) {
          const path = `/${[base, p]
            .filter((part) => part && part !== '/')
            .join('/')}`.replace(/\/+/g, '/');
          routes.push({ controller: ctor.name, handler, method, path });
        }
      }
    }
    return routes;
  }

  /** Library sources (not specs, not spec helpers) with comments removed. */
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
          out.push({
            file: full,
            code: readFileSync(full, 'utf8')
              .replace(/\/\*[\s\S]*?\*\//g, '')
              .replace(/^\s*\/\/.*$/gm, ''),
          });
        }
      }
    };
    walk(__dirname);
    return out;
  }

  it('BP-LIBRARY-FINE-APPEAL-001 BP-LIBRARY-FINE-ASSESS-001 BP-LIBRARY-RETURN-001 BP-RELEASE-AC-001 FR-021 the route inventory holds no pay or waive route, the only waiver is the capability-guarded appeal decision, and every library route sits behind the release guard that denies while no row is released', () => {
    const routes = libraryRoutes();
    expect(routes.length).toBeGreaterThan(30);

    // POST /library/fines/:id/pay and /library/fines/:id/waive are gone.
    expect(routes.filter((r) => /\/(pay|waive)(\/|$)/.test(r.path))).toEqual(
      [],
    );
    expect(routes).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          method: 'POST',
          path: '/library/fines/:id/pay',
        }),
        expect.objectContaining({
          method: 'POST',
          path: '/library/fines/:id/waive',
        }),
      ]),
    );
    // The re-pointed operations: policy, assessment and appeal decision.
    expect(routes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ method: 'POST', path: '/library/fines' }),
        expect.objectContaining({
          method: 'POST',
          path: '/library/fines/:id/appeals',
        }),
        expect.objectContaining({
          method: 'POST',
          path: '/library/fine-appeals/:id/decision',
        }),
        expect.objectContaining({
          method: 'POST',
          path: '/library/return/:borrowingId',
        }),
      ]),
    );

    // A waiver is an appeal decision by capability, never a role-label mutation.
    const decision = routes.find(
      (r) => r.path === '/library/fine-appeals/:id/decision',
    );
    expect(decision).toBeDefined();
    const ctor = libraryControllers().find(
      (c) => c.name === decision?.controller,
    );
    const fn = (ctor?.prototype as Record<string, object>)[
      decision?.handler as string
    ];
    expect(Reflect.getMetadata('library:capability', fn)).toBe(
      'library.fine.decide-appeal',
    );

    // BP-RELEASE-AC-001: no library row is released, so no route has a
    // reachable success path and the gate denies before authentication.
    for (const ctor of libraryControllers()) {
      const guards = Reflect.getMetadata('__guards__', ctor) as unknown[];
      expect(guards).toEqual(expect.arrayContaining([LibraryReleaseGuard]));
    }
    const denial = (() => {
      try {
        new LibraryReleaseGuard().canActivate();
        return null;
      } catch (err) {
        return err;
      }
    })();
    expect(denial).toBeInstanceOf(NotFoundException);
    expect((denial as NotFoundException).getResponse()).toMatchObject({
      statusCode: 404,
      code: 'LIBRARY_NOT_RELEASED',
    });
  });

  it('BP-LIBRARY-RETURN-001 BP-RELEASE-AC-001 FR-021 an out-of-scope return reads as absent with no effect, and the retired prototype borrow route refuses 410 before any service call', async () => {
    const fineTouches: string[] = [];
    const facts: Array<Record<string, unknown>> = [];
    const loan: Record<string, unknown> = {
      id: 'loan-f23-fr021',
      tenant_id: TENANT,
      book_id: 'book-f23-fr021',
      copy_id: null,
      returned_date: null,
      due_date: new Date('2020-01-01'),
      fine_amount: '15.00',
    };
    const tripwire = new Proxy(
      {},
      {
        get: (_t, key) => {
          fineTouches.push(String(key));
          return () => {
            throw new Error(`service touched: ${String(key)}`);
          };
        },
      },
    );
    const tx = {
      library_borrowings: {
        findFirst: jest.fn(async () => ({
          ...loan,
          library_books: { organization_id: SCHOOL },
          library_copies: null,
        })),
        updateMany: jest.fn(
          async ({ data }: { data: Record<string, unknown> }) => {
            Object.assign(loan, data);
            return { count: 1 };
          },
        ),
      },
      library_return_facts: {
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          facts.push(data);
          return data;
        }),
        findFirst: jest.fn(async () => null),
      },
      audit_logs: { create: jest.fn(async () => ({})) },
      library_fines: tripwire,
      library_fine_obligations: tripwire,
    };
    const prisma = {
      tenants: {
        findUnique: jest.fn(async () => ({ timezone: 'Africa/Nairobi' })),
      },
      $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
    };

    // Refusal: a borrowing outside the caller's scope reads as absent.
    const missingTx = {
      ...tx,
      library_borrowings: {
        findFirst: jest.fn(async () => null),
        updateMany: jest.fn(async () => ({ count: 0 })),
      },
    };
    const missing = {
      ...prisma,
      $transaction: jest.fn(async (cb: (t: typeof missingTx) => unknown) =>
        cb(missingTx),
      ),
    };
    await expect(
      returnLibraryBook(
        missing as unknown as PrismaService,
        'loan-f23-absent',
        TENANT,
        SCOPE,
        LIBRARIAN,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(facts).toHaveLength(0);
    expect(loan.returned_date).toBeNull();

    // The return itself: no fine, no obligation, no counter, history kept.
    const result = await returnLibraryBook(
      prisma as unknown as PrismaService,
      'loan-f23-fr021',
      TENANT,
      SCOPE,
      LIBRARIAN,
    );
    expect(result).not.toHaveProperty('fine_amount');
    expect(result).toMatchObject({
      id: 'loan-f23-fr021',
      returned_date: expect.any(String),
    });
    expect(loan).toMatchObject({ id: 'loan-f23-fr021' });
    expect(loan.returned_date).not.toBeNull();
    expect(facts).toHaveLength(1);
    expect(Object.keys(facts[0])).not.toContain('fine_amount');
    expect(fineTouches).toEqual([]);

    // The retired prototype borrow refuses before it can touch a service.
    const controller = new LibraryCirculationController(
      tripwire as LibraryService,
      tripwire as LibraryCirculationService,
    );
    const err = (() => {
      try {
        controller.borrowBook();
        return null;
      } catch (thrown) {
        return thrown;
      }
    })();
    expect(err).toBeInstanceOf(DomainException);
    expect((err as DomainException).code).toBe(
      ErrorCode.LIBRARY_LEGACY_ROUTE_RETIRED,
    );
    expect((err as DomainException).getStatus()).toBe(410);
    expect(fineTouches).toEqual([]);
  });

  it('BP-LIBRARY-FINE-ASSESS-001 BP-LIBRARY-RETURN-001 FR-021 no library source outside migrations keeps the removed DAILY_OVERDUE_FINE auto-fine or writes the available_copies counter', () => {
    const offenders = librarySources()
      .filter(({ code }) =>
        /DAILY_OVERDUE_FINE|SET\s+available_copies|available_copies\s*[:=]|markLibraryFine(Paid|Waived)/.test(
          code,
        ),
      )
      .map(({ file }) => file);
    expect(offenders).toEqual([]);
  });
});
