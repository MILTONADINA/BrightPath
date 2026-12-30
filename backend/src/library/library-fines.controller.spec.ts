import { UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { requestFixture } from '../../test/request-fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { LibraryFinesController } from './library-fines.controller';
import { LibraryService } from './library.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { LibraryFineListQueryDto } from './dto/library-list-query.dto';
import { DECORATORS } from '@nestjs/swagger';
import { LibraryFineStatus } from './library-query.enums';
import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { assessLibraryFine } from './library-fine-assess.helper';
import {
  decideLibraryFineAppeal,
  fileLibraryFineAppeal,
} from './library-fine-appeal.helper';
import {
  AssessFineDto,
  DecideFineAppealDto,
  FileFineAppealDto,
} from './dto/library-fine-appeal.dto';
import {
  ASSESSOR,
  LIBRARIAN,
  LOAN,
  LOSS,
  REVIEWER,
  TENANT,
  buildFineDb,
  localDayOffset,
} from './library-fine-test-db.spec-helper';

describe('LibraryFinesController', () => {
  let controller: LibraryFinesController;

  const mockService = {
    findFines: jest.fn(),
  };

  const req: any = { user: { tenant_id: 't1', sub: 'u1' } };
  const noTenantReq = () => ({ user: { sub: 'u1' } }) as any;
  const reqNoUser = () => ({}) as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LibraryFinesController],
      providers: [{ provide: LibraryService, useValue: mockService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<LibraryFinesController>(LibraryFinesController);
  });

  afterEach(() => jest.clearAllMocks());

  const getSvc = () => controller['libraryService'] as any;

  describe('fines', () => {
    it('should list fines with filters', async () => {
      mockService.findFines.mockResolvedValue([]);
      const result = await controller.findFines(req, {
        studentId: 's1',
        status: 'pending',
      });
      expect(mockService.findFines).toHaveBeenCalledWith('t1', 'u1', {
        studentId: 's1',
        status: 'pending',
      });
      expect(result).toEqual([]);
    });

    it('rejects a fine status outside the same enum OpenAPI publishes (FR-002)', async () => {
      const pipe = new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      });
      await expect(
        pipe.transform(
          { status: 'invented' },
          { type: 'query', metatype: LibraryFineListQueryDto },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        pipe.transform(
          {},
          { type: 'query', metatype: LibraryFineListQueryDto },
        ),
      ).resolves.toEqual(expect.objectContaining({ status: undefined }));

      const enumValues = Reflect.getMetadata(
        DECORATORS.API_MODEL_PROPERTIES,
        LibraryFineListQueryDto.prototype,
        'status',
      ) as { enum?: string[] } | undefined;
      expect(enumValues?.enum).toEqual(Object.values(LibraryFineStatus));
    });
  });

  // =========================================================================
  // BRANCH COVERAGE — null/undefined tenant_id
  // =========================================================================
  describe('branch: findFines with no tenant_id', () => {
    it('rejects with 403 and never calls the service when tenant_id is missing', async () => {
      await expect(async () =>
        controller.findFines(noTenantReq()),
      ).rejects.toThrow(ForbiddenException);
      expect(getSvc().findFines).not.toHaveBeenCalled();
    });
  });

  // Branch coverage — req.user undefined
  it('findFines rejects with 403 and never calls the service when req.user is undefined', async () => {
    await expect(async () => controller.findFines(reqNoUser())).rejects.toThrow(
      ForbiddenException,
    );
    expect(getSvc().findFines).not.toHaveBeenCalled();
  });

  // branch coverage — findFines with all filters
  it('should pass studentId and status to findFines', () => {
    getSvc().findFines = jest.fn().mockResolvedValue([]);
    controller.findFines(req, { studentId: 'stu1', status: 'pending' });
    expect(getSvc().findFines).toHaveBeenCalledWith('t1', 'u1', {
      studentId: 'stu1',
      status: 'pending',
    });
  });

  // ========== MISSING IDENTITY: FAIL CLOSED ==========

  // Every route reads tenant and actor from the verified JWT. A request without
  // them is refused before the service runs (Prisma is service_role: a
  // tenantless call would be an unscoped query).
  type IdentityRoute = [
    name: string,
    owner: Record<string, unknown>,
    method: string,
    call: (r: Request) => unknown,
    refusal: new (...args: never[]) => Error,
  ];
  const identityRoutes = (): IdentityRoute[] => [
    [
      'findFines',
      mockService,
      'findFines',
      (r) => controller.findFines(r, new LibraryFineListQueryDto()),
      ForbiddenException,
    ],
  ];
  const CLAIMLESS: [string, () => Request][] = [
    ['user absent', () => requestFixture()],
    ['user empty', () => requestFixture({ user: {} })],
    [
      'falsy tenant/sub',
      () => requestFixture({ user: { sub: '', tenant_id: '' } }),
    ],
  ];

  describe.each(CLAIMLESS)('request with %s', (_shape, build) => {
    it.each(identityRoutes().map((route) => [route[0], route] as const))(
      '%s is refused and never reaches the service',
      async (_name, [, owner, method, call, refusal]) => {
        jest.clearAllMocks();
        await expect(
          Promise.resolve().then(() => call(build())),
        ).rejects.toThrow(refusal);
        expect(owner[method]).not.toHaveBeenCalled();
      },
    );
  });

  it.each(
    identityRoutes()
      .filter((route) => ['findFines'].includes(route[0]))
      .map((route) => [route[0], route] as const),
  )(
    '%s is refused with 401 when the tenant is present but the actor is not',
    async (_name, [, owner, method, call]) => {
      jest.clearAllMocks();
      const r = requestFixture({ user: { tenant_id: 'tenant-1', sub: '' } });
      await expect(Promise.resolve().then(() => call(r))).rejects.toThrow(
        UnauthorizedException,
      );
      expect(owner[method]).not.toHaveBeenCalled();
    },
  );
});

// feature-23 D3 anchors (features/feature-23-library.md Test Coverage Map,
// features/anchors/BPA-LIBRARY.json PRODUCT-D3-BPA-LIBRARY): the fine
// assessment and appeal primitives against the in-memory fine database.
describe('Library D3 server primitive', () => {
  const d3Intent = (n: number) =>
    `8c000000-0000-4000-8000-0000000d3${String(n).padStart(3, '0')}`;
  const refusal = (promise: Promise<unknown>) =>
    promise.then(
      () => undefined,
      (e: unknown) => e,
    );
  const codeOf = (err: unknown) =>
    err instanceof DomainException
      ? (err.getResponse() as { code: string }).code
      : err;
  let fake: ReturnType<typeof buildFineDb>;
  let prisma: PrismaService;

  beforeEach(() => {
    fake = buildFineDb();
    prisma = fake.db as unknown as PrismaService;
  });

  const assess = (
    source: { loanId?: string; lossId?: string },
    amount: string,
    n: number,
    currency = 'KES',
  ) =>
    assessLibraryFine(prisma, {
      tenantId: TENANT,
      actorUserId: ASSESSOR,
      ...source,
      amount,
      currency,
      intentId: d3Intent(n),
    });

  it('BP-LIBRARY-FINE-APPEAL-AC-001 a timely appeal preserves disputed value', async () => {
    // The appeal and decision requests need a reason and an intent.
    expect(
      validateSync(plainToInstance(FileFineAppealDto, {}))
        .map((e) => e.property)
        .sort(),
    ).toEqual(['intent_id', 'reason']);
    expect(
      validateSync(
        plainToInstance(DecideFineAppealDto, {
          outcome: 'waived',
          intent_id: d3Intent(1),
        }),
      ).map((e) => e.property),
    ).toEqual(expect.arrayContaining(['outcome', 'reason']));

    // Given a fine assessed 13 days ago under a 14-day policy window.
    const fine = await assess({ loanId: LOAN }, '40.00', 1);
    const row = fake.fines.find((r) => r.id === fine.id) as Record<
      string,
      unknown
    >;
    row.assessed_on = localDayOffset(13);

    const appeal = await fileLibraryFineAppeal(prisma, {
      tenantId: TENANT,
      actorUserId: LIBRARIAN,
      fineId: fine.id,
      reason: 'Returned on time',
      intentId: d3Intent(2),
    });

    // Then the timely appeal preserves the disputed value and its notice.
    expect(appeal).toMatchObject({
      timely: true,
      status: 'open',
      disputed_amount: new Prisma.Decimal('40.00'),
      filed_by: LIBRARIAN,
    });
    expect(fake.fines[0]).toMatchObject({
      status: 'disputed',
      amount: new Prisma.Decimal('40.00'),
      policy_version_id: fake.policies[0].id,
    });

    // A late appeal under the actual policy's refuse rule is refused.
    const late = await assess({ lossId: LOSS }, '10.00', 3);
    const lateRow = fake.fines.find((r) => r.id === late.id) as Record<
      string,
      unknown
    >;
    lateRow.assessed_on = localDayOffset(15);
    expect(
      codeOf(
        await refusal(
          fileLibraryFineAppeal(prisma, {
            tenantId: TENANT,
            actorUserId: LIBRARIAN,
            fineId: late.id,
            reason: 'late',
            intentId: d3Intent(4),
          }),
        ),
      ),
    ).toBe(ErrorCode.LIBRARY_APPEAL_WINDOW_CLOSED);

    // A role label cannot decide: the assessor and the appellant are refused
    // even when the appellant holds an admin role row.
    const decide = (actor: string, outcome: 'upheld' | 'reversed', n: number) =>
      decideLibraryFineAppeal(prisma, {
        tenantId: TENANT,
        actorUserId: actor,
        appealId: appeal.id,
        outcome,
        reason: 'Not chargeable',
        intentId: d3Intent(n),
      });
    expect(await refusal(decide(ASSESSOR, 'reversed', 5))).toBeInstanceOf(
      ForbiddenException,
    );
    fake.db.user_roles.findMany = async () => [
      { role: 'admin', organization_id: null },
    ];
    expect(await refusal(decide(LIBRARIAN, 'reversed', 6))).toBeInstanceOf(
      ForbiddenException,
    );
    expect(fake.appeals[0]).toMatchObject({ status: 'open' });

    // And a reversal by a distinct reviewer appends a financial correction.
    await decide(REVIEWER, 'reversed', 7);
    expect(fake.appeals[0]).toMatchObject({
      status: 'reversed',
      decided_by: REVIEWER,
      decision_reason: 'Not chargeable',
    });
    const obligation = fake.obligations.find((o) => o.fine_id === fine.id);
    expect(obligation).toMatchObject({ amount_minor: 4000n });
    expect(fake.corrections).toEqual([
      expect.objectContaining({
        obligation_id: obligation?.id,
        appeal_id: appeal.id,
        kind: 'reversal',
        amount_minor: -4000n,
        currency: 'KES',
      }),
    ]);
    expect(fake.fines[0]).toMatchObject({
      amount: new Prisma.Decimal('40.00'),
    });
  });

  it('BP-LIBRARY-FINE-ASSESS-AC-001 a loss record cannot directly mutate balance', async () => {
    // The assessment request needs an exact positive amount, an ISO currency
    // and an intent.
    expect(
      validateSync(
        plainToInstance(AssessFineDto, {
          loss_id: LOSS,
          amount: '0.00',
          currency: 'kes',
        }),
      ).map((e) => e.property),
    ).toEqual(expect.arrayContaining(['amount', 'currency', 'intent_id']));

    // Given a recorded loss: it carries no balance of its own.
    const lossBefore = JSON.stringify(fake.lossFacts);
    const loansBefore = JSON.stringify(fake.loans);
    expect(fake.lossFacts).toHaveLength(1);
    expect(fake.fines).toHaveLength(0);
    expect(fake.obligations).toHaveLength(0);

    // A currency other than the policy currency, or two sources, refuse.
    expect(
      codeOf(await refusal(assess({ lossId: LOSS }, '60.00', 10, 'USD'))),
    ).toBe(ErrorCode.LIBRARY_FINE_CURRENCY_MISMATCH);
    expect(
      await refusal(assess({ lossId: LOSS, loanId: LOAN }, '60.00', 11)),
    ).toMatchObject({ status: 400 });
    expect(fake.fines).toHaveLength(0);

    // Only the assessment route writes the obligation, bound to currency,
    // policy version, eligible source and remaining headroom.
    const fine = await assess({ lossId: LOSS }, '60.00', 12);
    expect(fine).toMatchObject({
      status: 'pending',
      currency: 'KES',
      policy_version_id: fake.policies[0].id,
      source_kind: 'loss',
      source_id: LOSS,
      assessed_by: ASSESSOR,
    });
    expect(fake.obligations).toEqual([
      expect.objectContaining({
        fine_id: fine.id,
        amount_minor: 6000n,
        currency: 'KES',
        policy_version_id: fake.policies[0].id,
        source_kind: 'loss',
      }),
    ]);
    const over = await refusal(assess({ lossId: LOSS }, '40.01', 13));
    expect(codeOf(over)).toBe(ErrorCode.LIBRARY_FINE_HEADROOM_EXCEEDED);
    expect((over as DomainException).getResponse()).toMatchObject({
      details: { remaining: '40.00' },
    });
    expect(fake.fines).toHaveLength(1);

    // The loss fact is unchanged and the obligation writes nothing onto the
    // loan, so it cannot block the return or a record by default.
    expect(JSON.stringify(fake.lossFacts)).toBe(lossBefore);
    expect(JSON.stringify(fake.loans)).toBe(loansBefore);
  });
});
