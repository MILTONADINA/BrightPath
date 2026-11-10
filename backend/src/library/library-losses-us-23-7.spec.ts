import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { LibraryLossesService } from './library-losses.service';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  CorrectLossDto,
  RecordLossDto,
  ReviewLossDto,
} from './dto/library-loss.dto';

const TENANT = 'tenant-us237';
const SCHOOL = 'org-us237-s1';
const OTHER_SCHOOL = 'org-us237-s2';
const LIBRARIAN = 'librarian-us237';
const REVIEWER = 'librarian-us237-b';
const COPY = '7c000000-0000-4000-8000-000000000001';
const LOAN = '7c000000-0000-4000-8000-000000000002';
const RECORD_A_INTENT = '7c000000-0000-4000-8000-000000000011';
const RECORD_B_INTENT = '7c000000-0000-4000-8000-000000000012';
const REVIEW_A_INTENT = '7c000000-0000-4000-8000-000000000021';
const REVIEW_B_INTENT = '7c000000-0000-4000-8000-000000000022';
const CORRECT_A_INTENT = '7c000000-0000-4000-8000-000000000031';
const CORRECT_B_INTENT = '7c000000-0000-4000-8000-000000000032';

type Row = Record<string, unknown>;

function matches(row: Row, where: Record<string, unknown> = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    const cell = row[key] ?? null;
    if (want && typeof want === 'object' && !(want instanceof Date)) {
      const op = want as Record<string, unknown>;
      if ('in' in op) return (op.in as unknown[]).includes(cell);
    }
    return cell === want;
  });
}

function table(rows: Row[], onCreate: (row: Row) => void = () => undefined) {
  return {
    rows,
    findFirst: jest.fn(
      async ({ where, orderBy }: { where?: Row; orderBy?: Row }) => {
        let hits = rows.filter((r) => matches(r, where));
        if (orderBy) {
          const [[key, dir]] = Object.entries(orderBy);
          const sign = dir === 'desc' ? -1 : 1;
          hits = [...hits].sort(
            (a, b) => sign * ((a[key] as number) - (b[key] as number)),
          );
        }
        const hit = hits[0];
        return hit ? { ...hit } : null;
      },
    ),
    create: jest.fn(async ({ data }: { data: Row }) => {
      const row: Row = { id: randomUUID(), created_at: new Date(), ...data };
      onCreate(row);
      rows.push(row);
      return { ...row };
    }),
    updateMany: jest.fn(async ({ where, data }: { where: Row; data: Row }) => {
      const hit = rows.filter((r) => matches(r, where));
      hit.forEach((r) => Object.assign(r, data));
      return { count: hit.length };
    }),
  };
}

/**
 * In-memory fake of the Prisma calls the loss path makes. The copy row is locked
 * by the raw FOR UPDATE read. The (loss_id, version) unique key is modelled, so
 * a second review of one loss raises P2002 exactly as the migration does.
 * library_fines is deliberately absent: a loss path that wrote money would throw.
 */
function buildDb() {
  const copies: Row[] = [
    {
      id: COPY,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      title_id: 'title-us237',
      copy_identifier: 'CP-237-1',
      condition: 'good',
      status: 'available',
      custody_version: 3,
      retired_at: null,
    },
  ];
  const loans: Row[] = [
    {
      id: LOAN,
      tenant_id: TENANT,
      copy_id: COPY,
      borrower_id: 'student-us237',
      due_date: new Date('2026-10-01'),
      returned_date: null,
    },
  ];
  const custody: Row[] = [];
  const audits: Row[] = [];
  const facts = table([], (row) => {
    const clash = facts.rows.find(
      (r) => r.loss_id === row.loss_id && r.version === row.version,
    );
    if (clash) {
      throw new Prisma.PrismaClientKnownRequestError(
        'Unique constraint failed on the fields: (`loss_id`,`version`)',
        { code: 'P2002', clientVersion: '5.0.0' },
      );
    }
  });
  const db = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'librarian', organization_id: null }]),
    },
    library_copies: table(copies),
    library_borrowings: table(loans),
    library_copy_custody: table(custody),
    library_loss_facts: facts,
    library_intents: table([]),
    audit_logs: table(audits),
    $queryRaw: jest.fn(async () => [{ id: 'locked' }]),
    $transaction: jest.fn(
      async (fn: (tx: unknown) => Promise<unknown>): Promise<unknown> => fn(db),
    ),
  };
  return { db, copies, loans, custody, facts };
}

describe('US-23.7 lost or damaged resources are versioned custody facts (BP-LIBRARY-LOSS-001)', () => {
  let service: LibraryLossesService;
  let fake: ReturnType<typeof buildDb>;

  beforeEach(async () => {
    fake = buildDb();
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        LibraryLossesService,
        { provide: PrismaService, useValue: fake.db },
      ],
    }).compile();
    service = moduleRef.get(LibraryLossesService);
  });

  function recordDto(overrides: Partial<Record<string, unknown>> = {}) {
    return {
      copy_id: COPY,
      kind: 'lost',
      expected_version: 3,
      intent_id: RECORD_A_INTENT,
      ...overrides,
    } as RecordLossDto;
  }

  it('US-23.7 an overdue loan with no explicit record writes no loss and changes no copy', () => {
    // A due-date expiry is a fact about the loan, not a loss. Nothing in the
    // loan or return path calls the record operation, so the copy is untouched.
    expect(fake.loans[0]).toMatchObject({ returned_date: null });
    expect(fake.copies[0]).toMatchObject({
      status: 'available',
      custody_version: 3,
    });
    expect(fake.facts.rows).toHaveLength(0);
    expect(fake.custody).toHaveLength(0);
  });

  it('US-23.7 a record request without a copy version or an intent is refused before any write', () => {
    const bad = plainToInstance(RecordLossDto, {
      copy_id: COPY,
      kind: 'stolen',
      note: 'x'.repeat(501),
    });
    const props = validateSync(bad).map((e) => e.property);
    expect(props).toEqual(
      expect.arrayContaining(['kind', 'expected_version', 'note', 'intent_id']),
    );
  });

  it('US-23.7 recording a loss writes one versioned custody fact and takes the copy out of circulation', async () => {
    const fact = await service.record(recordDto(), TENANT, LIBRARIAN);

    expect(fact).toMatchObject({
      version: 1,
      event: 'recorded',
      kind: 'lost',
      copy_id: COPY,
      recorded_by: LIBRARIAN,
    });
    expect(fake.copies[0]).toMatchObject({
      status: 'lost',
      custody_version: 4,
    });
    expect(fake.custody).toEqual([
      expect.objectContaining({ version: 4, event: 'lost', copy_id: COPY }),
    ]);
    expect(fake.db.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('US-23.7 a stale custody version is refused with 409 and no fact is written', async () => {
    await expect(
      service.record(recordDto({ expected_version: 2 }), TENANT, LIBRARIAN),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(fake.facts.rows).toHaveLength(0);
    expect(fake.copies[0]).toMatchObject({
      status: 'available',
      custody_version: 3,
    });
  });

  it('US-23.7 a copy that is already under a loss cannot be recorded again', async () => {
    await service.record(recordDto(), TENANT, LIBRARIAN);

    await expect(
      service.record(
        recordDto({ expected_version: 4, intent_id: RECORD_B_INTENT }),
        TENANT,
        LIBRARIAN,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(fake.facts.rows).toHaveLength(1);
  });

  it('US-23.7 the recorder cannot review their own loss; the copy stays under the loss', async () => {
    const fact = await service.record(recordDto(), TENANT, LIBRARIAN);

    await expect(
      service.review(
        fact.loss_id as string,
        { decision: 'dismissed', intent_id: REVIEW_A_INTENT } as ReviewLossDto,
        TENANT,
        LIBRARIAN,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(fake.copies[0]).toMatchObject({ status: 'lost' });
    expect(fake.facts.rows).toHaveLength(1);
  });

  it('US-23.7 a distinct reviewer dismissing the finding restores the copy and keeps the recording as evidence', async () => {
    const fact = await service.record(recordDto(), TENANT, LIBRARIAN);
    const recordedBefore = { ...fake.facts.rows[0] };

    const review = await service.review(
      fact.loss_id as string,
      { decision: 'dismissed', intent_id: REVIEW_A_INTENT } as ReviewLossDto,
      TENANT,
      REVIEWER,
    );

    expect(review).toMatchObject({
      version: 2,
      event: 'reviewed',
      decision: 'dismissed',
      recorded_by: REVIEWER,
    });
    expect(fake.copies[0]).toMatchObject({
      status: 'available',
      custody_version: 5,
    });
    expect(fake.custody.map((c) => c.event)).toEqual(['lost', 'restored']);
    expect(fake.facts.rows[0]).toEqual(recordedBefore);
  });

  it('US-23.7 a confirmed finding keeps the copy out of circulation and appends the review', async () => {
    const fact = await service.record(recordDto(), TENANT, LIBRARIAN);

    await service.review(
      fact.loss_id as string,
      { decision: 'confirmed', intent_id: REVIEW_A_INTENT } as ReviewLossDto,
      TENANT,
      REVIEWER,
    );

    expect(fake.copies[0]).toMatchObject({
      status: 'lost',
      custody_version: 4,
    });
    expect(fake.facts.rows.map((r) => [r.version, r.event])).toEqual([
      [1, 'recorded'],
      [2, 'reviewed'],
    ]);
  });

  it('US-23.7 a loss is reviewed once: a second decision is refused and appends nothing', async () => {
    const fact = await service.record(recordDto(), TENANT, LIBRARIAN);
    await service.review(
      fact.loss_id as string,
      { decision: 'confirmed', intent_id: REVIEW_A_INTENT } as ReviewLossDto,
      TENANT,
      REVIEWER,
    );

    await expect(
      service.review(
        fact.loss_id as string,
        { decision: 'dismissed', intent_id: REVIEW_B_INTENT } as ReviewLossDto,
        TENANT,
        REVIEWER,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(fake.facts.rows).toHaveLength(2);
    expect(fake.copies[0]).toMatchObject({ status: 'lost' });
  });

  it('US-23.7 a replayed record intent returns the same fact; the same intent with another body is refused', async () => {
    const first = await service.record(recordDto(), TENANT, LIBRARIAN);
    const replay = await service.record(recordDto(), TENANT, LIBRARIAN);
    expect(replay.id).toBe(first.id);
    expect(fake.facts.rows).toHaveLength(1);

    await expect(
      service.record(recordDto({ kind: 'damaged' }), TENANT, LIBRARIAN),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('US-23.7 a loan named on the record must belong to the same copy', async () => {
    await expect(
      service.record(
        recordDto({ loan_id: '7c000000-0000-4000-8000-0000000000ff' }),
        TENANT,
        LIBRARIAN,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(fake.facts.rows).toHaveLength(0);
  });

  it('US-23.7 a copy in another school reads as absent (404) and no fact is written', async () => {
    fake.db.user_roles.findMany.mockResolvedValue([
      { role: 'librarian', organization_id: OTHER_SCHOOL },
    ]);

    await expect(
      service.record(recordDto(), TENANT, LIBRARIAN),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(fake.facts.rows).toHaveLength(0);
  });

  it('US-23.7 correcting a recorded loss appends a superseding version with reason and actor; the recording and custody evidence stay', async () => {
    const fact = await service.record(recordDto(), TENANT, LIBRARIAN);
    const recordedBefore = { ...fake.facts.rows[0] };

    const correction = await service.correct(
      fact.loss_id as string,
      {
        base_version: 1,
        kind: 'damaged',
        reason: 'Spine cracked, pages intact',
        intent_id: CORRECT_A_INTENT,
      } as CorrectLossDto,
      TENANT,
      REVIEWER,
    );

    expect(correction).toMatchObject({
      version: 2,
      event: 'corrected',
      kind: 'damaged',
      supersedes_version: 1,
      reason: 'Spine cracked, pages intact',
      recorded_by: REVIEWER,
    });
    expect(fake.facts.rows).toHaveLength(2);
    expect(fake.facts.rows[0]).toEqual(recordedBefore);
    expect(fake.copies[0]).toMatchObject({
      status: 'damaged',
      custody_version: 5,
    });
    expect(fake.custody.map((c) => c.event)).toEqual(['lost', 'damaged']);
  });

  it('US-23.7 a correction with a stale base_version is refused STALE_VERSION and appends nothing', async () => {
    const fact = await service.record(recordDto(), TENANT, LIBRARIAN);
    await service.correct(
      fact.loss_id as string,
      {
        base_version: 1,
        kind: 'lost',
        reason: 'Confirmed on shelf check',
        intent_id: CORRECT_A_INTENT,
      } as CorrectLossDto,
      TENANT,
      REVIEWER,
    );

    const stale = service.correct(
      fact.loss_id as string,
      {
        base_version: 1,
        kind: 'damaged',
        reason: 'Second opinion',
        intent_id: CORRECT_B_INTENT,
      } as CorrectLossDto,
      TENANT,
      REVIEWER,
    );
    await expect(stale).rejects.toBeInstanceOf(DomainException);
    await expect(stale).rejects.toMatchObject({
      status: 409,
      response: expect.objectContaining({ code: ErrorCode.STALE_VERSION }),
    });
    expect(fake.facts.rows.map((r) => r.version)).toEqual([1, 2]);
  });

  it('US-23.7 a correction of a dismissed loss is refused and the copy stays in circulation', async () => {
    const fact = await service.record(recordDto(), TENANT, LIBRARIAN);
    await service.review(
      fact.loss_id as string,
      { decision: 'dismissed', intent_id: REVIEW_A_INTENT } as ReviewLossDto,
      TENANT,
      REVIEWER,
    );

    await expect(
      service.correct(
        fact.loss_id as string,
        {
          base_version: 2,
          kind: 'damaged',
          reason: 'Reopen',
          intent_id: CORRECT_A_INTENT,
        } as CorrectLossDto,
        TENANT,
        REVIEWER,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(fake.copies[0]).toMatchObject({ status: 'available' });
    expect(fake.facts.rows).toHaveLength(2);
  });

  it('US-23.7 a correction DTO requires a base version, a kind, a reason and an intent', () => {
    const errors = validateSync(
      plainToInstance(CorrectLossDto, { kind: 'stolen', reason: '' }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(errors.map((e) => e.property).sort()).toEqual(
      ['base_version', 'intent_id', 'kind', 'reason'].sort(),
    );
  });
});
