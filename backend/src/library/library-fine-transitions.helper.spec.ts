import {
  BadRequestException,
  ForbiddenException,
  ValidationPipe,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { LIBRARY_ROUTE_GUARDS } from './library-route-guards';
import { LIBRARY_CAPABILITY_KEY } from './library-capability.guard';
import { LibraryFineAppealsController } from './library-fine-appeals.controller';
import { LibraryFineAppealsService } from './library-fine-appeals.service';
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

/**
 * feature-23 D4 anchors (features/feature-23-library.md Test Coverage Map,
 * features/anchors/BPA-LIBRARY.json PRODUCT-D4-BPA-LIBRARY): the fine
 * transitions (assess -> appeal -> decision) composed end to end. Each request
 * body passes the validation pipe, the real LibraryFineAppealsController and
 * service, and the real assess/appeal/obligation helpers, against the
 * in-memory fine database (library-fine-test-db.spec-helper.ts).
 */
const PIPE = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

async function body<T>(
  metatype: new () => T,
  plain: Record<string, unknown>,
): Promise<T> {
  return (await PIPE.transform(plain, { type: 'body', metatype })) as T;
}

const req = (actor: string) =>
  ({ user: { tenant_id: TENANT, sub: actor } }) as unknown as Request;
const intent = (n: number) =>
  `8c000000-0000-4000-8000-0000000d4${String(n).padStart(3, '0')}`;

function refusal(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => undefined,
    (e: unknown) => e,
  );
}

function codeOf(err: unknown): unknown {
  return err instanceof DomainException
    ? (err.getResponse() as { code: string }).code
    : err;
}

describe('Library D4 joined journey', () => {
  let fake: ReturnType<typeof buildFineDb>;
  let controller: LibraryFineAppealsController;

  beforeEach(() => {
    fake = buildFineDb();
    controller = new LibraryFineAppealsController(
      new LibraryFineAppealsService(fake.db as unknown as PrismaService),
    );
  });

  const assess = async (
    source: Record<string, string>,
    amount: string,
    n: number,
    currency = 'KES',
  ) =>
    controller.assess(
      await body(AssessFineDto, {
        ...source,
        amount,
        currency,
        intent_id: intent(n),
      }),
      req(ASSESSOR),
    );

  it('BP-LIBRARY-FINE-APPEAL-AC-001 a timely appeal preserves disputed value', async () => {
    // The routes are release-gated and each names its own capability.
    expect(
      Reflect.getMetadata('__guards__', LibraryFineAppealsController),
    ).toEqual([...LIBRARY_ROUTE_GUARDS]);
    expect(
      Reflect.getMetadata(
        LIBRARY_CAPABILITY_KEY,
        LibraryFineAppealsController.prototype.decideAppeal,
      ),
    ).toBe('library.fine.decide-appeal');

    // Given a fine assessed 14 days ago under the 14-day policy window.
    const fine = await assess({ loan_id: LOAN }, '40.00', 1);
    const row = fake.fines.find((r) => r.id === fine.id) as Record<
      string,
      unknown
    >;
    row.assessed_on = localDayOffset(14);

    await expect(
      body(FileFineAppealDto, { intent_id: intent(2) }),
    ).rejects.toBeInstanceOf(BadRequestException);
    const appeal = await controller.fileAppeal(
      fine.id,
      await body(FileFineAppealDto, {
        reason: 'Returned on time',
        intent_id: intent(2),
      }),
      req(LIBRARIAN),
    );

    // Then the timely appeal preserves the disputed value under the actual policy.
    expect(appeal).toMatchObject({
      timely: true,
      status: 'open',
      disputed_amount: new Prisma.Decimal('40.00'),
    });
    expect(fake.fines[0]).toMatchObject({
      status: 'disputed',
      amount: new Prisma.Decimal('40.00'),
      policy_version_id: fake.policies[0].id,
    });

    // A role label cannot decide: the appellant with an admin role row and the
    // assessor are refused; a decision outcome outside the vocabulary is refused.
    fake.db.user_roles.findMany = async () => [
      { role: 'admin', organization_id: null },
    ];
    const decide = async (actor: string, outcome: string, n: number) =>
      controller.decideAppeal(
        appeal.id,
        await body(DecideFineAppealDto, {
          outcome,
          reason: 'Not chargeable',
          intent_id: intent(n),
        }),
        req(actor),
      );
    expect(await refusal(decide(LIBRARIAN, 'reversed', 3))).toBeInstanceOf(
      ForbiddenException,
    );
    expect(await refusal(decide(ASSESSOR, 'reversed', 4))).toBeInstanceOf(
      ForbiddenException,
    );
    expect(await refusal(decide(REVIEWER, 'waived', 5))).toBeInstanceOf(
      BadRequestException,
    );
    expect(fake.appeals[0]).toMatchObject({ status: 'open' });

    // And the reversal by a distinct reviewer appends a compensating fact,
    // leaving the original obligation intact; a second decision is refused.
    await decide(REVIEWER, 'reversed', 6);
    expect(fake.appeals[0]).toMatchObject({
      status: 'reversed',
      decided_by: REVIEWER,
      decision_reason: 'Not chargeable',
      disputed_amount: new Prisma.Decimal('40.00'),
    });
    expect(fake.obligations).toEqual([
      expect.objectContaining({ fine_id: fine.id, amount_minor: 4000n }),
    ]);
    expect(fake.corrections).toEqual([
      expect.objectContaining({
        appeal_id: appeal.id,
        kind: 'reversal',
        amount_minor: -4000n,
        currency: 'KES',
        created_by: REVIEWER,
      }),
    ]);
    expect(codeOf(await refusal(decide(REVIEWER, 'upheld', 7)))).toBe(
      ErrorCode.LIBRARY_APPEAL_NOT_OPEN,
    );
    expect(fake.corrections).toHaveLength(1);
  });

  it('BP-LIBRARY-FINE-ASSESS-AC-001 a loss record cannot directly mutate balance', async () => {
    expect(
      Reflect.getMetadata(
        LIBRARY_CAPABILITY_KEY,
        LibraryFineAppealsController.prototype.assess,
      ),
    ).toBe('library.fine.assess');

    // Given a recorded loss and no fine: the loss alone carries no balance.
    const lossBefore = JSON.stringify(fake.lossFacts);
    const loansBefore = JSON.stringify(fake.loans);
    expect(fake.fines).toHaveLength(0);

    // A body without an exact amount, an ISO currency or an intent never
    // reaches the service.
    await expect(
      body(AssessFineDto, { loss_id: LOSS, amount: '60', currency: 'kes' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(
      codeOf(await refusal(assess({ loss_id: LOSS }, '60.00', 10, 'USD'))),
    ).toBe(ErrorCode.LIBRARY_FINE_CURRENCY_MISMATCH);
    expect(fake.fines).toHaveLength(0);

    // Then only the assessment writes the obligation, bound to currency,
    // policy version, eligible source and headroom; the replay is the same fine.
    const fine = await assess({ loss_id: LOSS }, '60.00', 11);
    const replay = await assess({ loss_id: LOSS }, '60.00', 11);
    expect(replay.id).toBe(fine.id);
    expect(fine).toMatchObject({
      status: 'pending',
      currency: 'KES',
      policy_version_id: fake.policies[0].id,
      source_kind: 'loss',
      source_id: LOSS,
    });
    expect(fake.obligations).toEqual([
      expect.objectContaining({ amount_minor: 6000n, currency: 'KES' }),
    ]);
    const over = await refusal(assess({ loss_id: LOSS }, '40.01', 12));
    expect(codeOf(over)).toBe(ErrorCode.LIBRARY_FINE_HEADROOM_EXCEEDED);
    expect((over as DomainException).getStatus()).toBe(422);
    expect(fake.fines).toHaveLength(1);

    // The loss fact and the loan are unchanged, so the obligation never blocks
    // the return or an educational record by default.
    expect(JSON.stringify(fake.lossFacts)).toBe(lossBefore);
    expect(JSON.stringify(fake.loans)).toBe(loansBefore);
  });
});
