// INV-VERIFY-024-CLASS: Enumerates every backend production source and asserts only the named writers touch loss or fine tables and no scheduled job does.
import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import { LibraryLossesService } from './library-losses.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CorrectLossDto,
  RecordLossDto,
  ReviewLossDto,
} from './dto/library-loss.dto';

/**
 * FR-018 (features/feature-23-library.md): a loss or damage is only ever an
 * explicit, versioned custody fact. No job, due date or missing return creates
 * a loss or a money obligation; the reviewer must differ from the recorder; a
 * correction appends a superseding version and never edits prior evidence.
 * Fixtures mirror library-losses-us-23-7.spec.ts (not exported there).
 */

const TENANT = 'tenant-fr018';
const SCHOOL = 'org-fr018-s1';
const LIBRARIAN = 'librarian-fr018';
const REVIEWER = 'librarian-fr018-b';
const COPY = '7c000000-0000-4000-8000-000000000001';
const LOAN = '7c000000-0000-4000-8000-000000000002';
const RECORD_A_INTENT = '7c000000-0000-4000-8000-000000000011';
const REVIEW_A_INTENT = '7c000000-0000-4000-8000-000000000021';
const REVIEW_B_INTENT = '7c000000-0000-4000-8000-000000000022';
const CORRECT_A_INTENT = '7c000000-0000-4000-8000-000000000031';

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
      title_id: 'title-fr018',
      copy_identifier: 'CP-018-1',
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
      borrower_id: 'student-fr018',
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

const SRC = join(__dirname, '..');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return path.endsWith('.ts') && !path.endsWith('.spec.ts') ? [path] : [];
  });
}

const WRITE =
  /\b(?:tx|prisma|client|db|this\.prisma)\.(library_loss_facts|library_fines|library_fine_obligations)\.(create|createMany|upsert|update|updateMany)\b|INSERT\s+INTO\s+"?(library_loss_facts|library_fines|library_fine_obligations)\b/g;

/** Every non-spec backend file that writes a loss fact or a money row. */
function writers(): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const file of sourceFiles(SRC)) {
    const text = readFileSync(file, 'utf8');
    for (const m of text.matchAll(WRITE)) {
      const tableName = m[1] ?? m[3];
      const key = relative(SRC, file);
      out[key] = [...new Set([...(out[key] ?? []), tableName])].sort();
    }
  }
  return out;
}

describe('FR-018 loss and damage are explicit, reviewed, append-only facts', () => {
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

  it('FR-018 only the explicit loss operations write a loss fact, and only explicit assessment writes money', () => {
    expect(writers()).toEqual({
      // An explicit appeal or decision moves a fine's status; it creates no money.
      [join('library', 'library-fine-appeal.helper.ts')]: ['library_fines'],
      [join('library', 'library-fine-assess.helper.ts')]: [
        'library_fine_obligations',
        'library_fines',
      ],
      [join('library', 'library-loss-correction.helper.ts')]: [
        'library_loss_facts',
      ],
      [join('library', 'library-loss-review.helper.ts')]: [
        'library_loss_facts',
      ],
      [join('library', 'library-loss.helper.ts')]: ['library_loss_facts'],
    });
  });

  it('FR-018 no scheduled job, queue processor or cron route touches library loss or fine state', () => {
    const scheduled = sourceFiles(SRC).filter((file) => {
      const rel = relative(SRC, file);
      const text = readFileSync(file, 'utf8');
      const isJob =
        /@(Cron|Interval|Timeout)\(/.test(text) ||
        rel.startsWith(join('queues', '')) ||
        rel.startsWith(join('cli', '')) ||
        /cron/i.test(rel);
      return (
        isJob &&
        /library_(loss_facts|fines|fine_obligations|copies)|LibraryLosses|LibraryFine/.test(
          text,
        )
      );
    });
    expect(scheduled).toEqual([]);
    const library = sourceFiles(join(SRC, 'library'));
    expect(
      library.filter((file) =>
        /@(Cron|Interval|Timeout)\(/.test(readFileSync(file, 'utf8')),
      ),
    ).toEqual([]);
  });

  it('FR-018 the loss path never reads a due date or an overdue state', () => {
    const lossPath = [
      'library-loss.helper.ts',
      'library-loss-review.helper.ts',
      'library-loss-correction.helper.ts',
      'library-losses.service.ts',
    ].map((name) => readFileSync(join(__dirname, name), 'utf8'));
    for (const text of lossPath) {
      expect(text).not.toMatch(/due_date|overdue|returned_date/);
    }
  });

  it('FR-018 the loss service exposes only explicit record, review and correct operations', () => {
    const methods = Object.getOwnPropertyNames(LibraryLossesService.prototype)
      .filter((name) => name !== 'constructor')
      .sort();
    expect(methods).toEqual(['correct', 'record', 'review']);
  });

  it('FR-018 an overdue, unreturned loan leaves the copy in circulation with no fact or custody row', () => {
    expect(fake.loans[0]).toMatchObject({ returned_date: null });
    expect((fake.loans[0].due_date as Date).getTime()).toBeLessThan(Date.now());
    expect(fake.copies[0]).toMatchObject({
      status: 'available',
      custody_version: 3,
    });
    expect(fake.facts.rows).toHaveLength(0);
    expect(fake.custody).toHaveLength(0);
  });

  it('FR-018 recording a loss creates no money: the loss path has no fine table to write', async () => {
    await service.record(recordDto(), TENANT, LIBRARIAN);
    expect(fake.facts.rows).toHaveLength(1);
    expect('library_fines' in fake.db).toBe(false);
    expect('library_fine_obligations' in fake.db).toBe(false);
  });

  it('FR-018 the recorder cannot review their own record; a different reviewer can', async () => {
    const fact = await service.record(recordDto(), TENANT, LIBRARIAN);
    await expect(
      service.review(
        fact.loss_id as string,
        { decision: 'confirmed', intent_id: REVIEW_A_INTENT } as ReviewLossDto,
        TENANT,
        LIBRARIAN,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(fake.facts.rows).toHaveLength(1);

    const review = await service.review(
      fact.loss_id as string,
      { decision: 'confirmed', intent_id: REVIEW_B_INTENT } as ReviewLossDto,
      TENANT,
      REVIEWER,
    );
    expect(review).toMatchObject({
      version: 2,
      event: 'reviewed',
      decision: 'confirmed',
      recorded_by: REVIEWER,
    });
  });

  it('FR-018 a correction appends a superseding version and keeps every earlier fact and custody row', async () => {
    const fact = await service.record(recordDto(), TENANT, LIBRARIAN);
    const recorded = { ...fake.facts.rows[0] };
    const custodyBefore = fake.custody.map((row) => ({ ...row }));

    const correction = await service.correct(
      fact.loss_id as string,
      {
        base_version: 1,
        kind: 'damaged',
        reason: 'Found on the shelf with water damage',
        intent_id: CORRECT_A_INTENT,
      } as CorrectLossDto,
      TENANT,
      REVIEWER,
    );

    expect(correction).toMatchObject({
      version: 2,
      event: 'corrected',
      supersedes_version: 1,
      kind: 'damaged',
    });
    expect(fake.facts.rows.map((r) => r.version)).toEqual([1, 2]);
    expect(fake.facts.rows[0]).toEqual(recorded);
    expect(fake.custody.slice(0, custodyBefore.length)).toEqual(custodyBefore);
    expect(fake.custody.length).toBe(custodyBefore.length + 1);
    expect(fake.db.library_loss_facts.updateMany).not.toHaveBeenCalled();
  });

  it('BP-LIBRARY-LOSS-001 FR-018 an overdue loan creates no loss, an explicit record is reviewed only by a distinct reviewer, and a later correction appends a version while the earlier facts and custody stay', async () => {
    expect(fake.facts.rows).toHaveLength(0);
    expect(fake.loans[0]).toMatchObject({ returned_date: null });

    const fact = await service.record(recordDto(), TENANT, LIBRARIAN);
    expect(fake.facts.rows).toHaveLength(1);
    expect(fake.facts.rows[0]).toMatchObject({
      version: 1,
      recorded_by: LIBRARIAN,
    });
    // The overdue loan is untouched by the loss record: no culpability is attached to it.
    expect(fake.loans[0]).toMatchObject({ returned_date: null });

    await expect(
      service.review(
        fact.loss_id as string,
        { decision: 'confirmed', intent_id: REVIEW_A_INTENT } as ReviewLossDto,
        TENANT,
        LIBRARIAN,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(fake.facts.rows).toHaveLength(1);

    await service.review(
      fact.loss_id as string,
      { decision: 'confirmed', intent_id: REVIEW_B_INTENT } as ReviewLossDto,
      TENANT,
      REVIEWER,
    );
    const beforeCorrection = fake.facts.rows.map((row) => ({ ...row }));
    const custodyBefore = fake.custody.map((row) => ({ ...row }));

    const correction = await service.correct(
      fact.loss_id as string,
      {
        base_version: 2,
        kind: 'damaged',
        reason: 'Recovered with water damage',
        intent_id: CORRECT_A_INTENT,
      } as CorrectLossDto,
      TENANT,
      REVIEWER,
    );

    expect(correction).toMatchObject({ event: 'corrected', kind: 'damaged' });
    expect(fake.facts.rows.slice(0, beforeCorrection.length)).toEqual(
      beforeCorrection,
    );
    expect(fake.facts.rows.length).toBe(beforeCorrection.length + 1);
    expect(fake.custody.slice(0, custodyBefore.length)).toEqual(custodyBefore);
    expect(fake.db.library_loss_facts.updateMany).not.toHaveBeenCalled();
    expect('library_fines' in fake.db).toBe(false);
  });
});
