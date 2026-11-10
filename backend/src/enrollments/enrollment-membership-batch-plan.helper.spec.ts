import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CreateMembershipBatchDto,
  CreateMembershipBatchRowDto,
  MEMBERSHIP_BATCH_MAX_ITEMS,
} from './dto/membership-batch.dto';
import {
  checkMembershipBatchWithinBatch,
  chunkMembershipRows,
  MEMBERSHIP_BATCH_CHUNK_SIZE,
  membershipPayloadDigest,
  prepareMembershipRows,
  summarizeMembershipBatch,
  type MembershipBatchOutcome,
} from './enrollment-membership-batch-plan.helper';

const row = (n: number, overrides: Record<string, unknown> = {}) => ({
  intent_id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  student_id: `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  class_section_id: '20000000-0000-4000-8000-000000000001',
  academic_year_id: '30000000-0000-4000-8000-000000000001',
  ...overrides,
});

function dto(rows: unknown[]) {
  return plainToInstance(CreateMembershipBatchDto, { memberships: rows });
}

describe('CreateMembershipBatchDto bounds (BP-ENROLMENT-CREATE-001 batch, 1,500)', () => {
  it('accepts a batch of exactly 1,500 memberships', async () => {
    const rows = Array.from({ length: MEMBERSHIP_BATCH_MAX_ITEMS }, (_, i) =>
      row(i + 1),
    );
    expect(await validate(dto(rows))).toHaveLength(0);
  });

  it('refuses 1,501 memberships', async () => {
    const rows = Array.from(
      { length: MEMBERSHIP_BATCH_MAX_ITEMS + 1 },
      (_, i) => row(i + 1),
    );
    expect((await validate(dto(rows))).length).toBeGreaterThan(0);
  });

  it('refuses an empty batch', async () => {
    expect((await validate(dto([]))).length).toBeGreaterThan(0);
  });

  it('refuses a non-UUID id in any item', async () => {
    const errors = await validate(
      plainToInstance(
        CreateMembershipBatchRowDto,
        row(1, { student_id: 'not-a-uuid' }),
      ),
    );
    expect(errors.map((e) => e.property)).toContain('student_id');
  });

  it('refuses a missing academic period', async () => {
    const { academic_year_id: _omitted, ...withoutYear } = row(1);
    const errors = await validate(
      plainToInstance(CreateMembershipBatchRowDto, withoutYear),
    );
    expect(errors.map((e) => e.property)).toContain('academic_year_id');
  });
});

describe('membership batch plan', () => {
  it('flags an intent repeated in one request, ignoring case; the first occurrence is kept', () => {
    const rows = [
      row(1),
      row(2),
      row(1, { intent_id: row(1).intent_id.toUpperCase() }),
    ];
    expect(checkMembershipBatchWithinBatch(rows as never)).toEqual([
      {
        row: 2,
        field: 'intent_id',
        message: 'intent_id is repeated in this batch',
      },
    ]);
  });

  it('allows the same learner in two items with different intents (the writer decides the second)', () => {
    const rows = [row(1), row(2, { student_id: row(1).student_id })];
    expect(checkMembershipBatchWithinBatch(rows as never)).toEqual([]);
  });

  it('digests the membership fields case-insensitively and changes when a field changes', () => {
    const base = row(1) as never;
    expect(membershipPayloadDigest(base)).toBe(
      membershipPayloadDigest({
        ...(base as Record<string, string>),
        student_id: (base as { student_id: string }).student_id.toUpperCase(),
      } as never),
    );
    expect(membershipPayloadDigest(base)).not.toBe(
      membershipPayloadDigest(
        row(1, {
          class_section_id: '20000000-0000-4000-8000-000000000002',
        }) as never,
      ),
    );
  });

  it('chunks 1,500 items into 150 transactions of 10, in order', () => {
    const prepared = prepareMembershipRows(
      Array.from({ length: MEMBERSHIP_BATCH_MAX_ITEMS }, (_, i) =>
        row(i + 1),
      ) as never,
    );
    const chunks = chunkMembershipRows(prepared, MEMBERSHIP_BATCH_CHUNK_SIZE);
    expect(chunks).toHaveLength(150);
    expect(chunks.every((c) => c.length === 10)).toBe(true);
    expect(chunks[149][9].row).toBe(1499);
  });

  it('summarises outcomes by kind and returns them in request order', () => {
    const outcomes: MembershipBatchOutcome[] = [
      { row: 2, intent_id: 'c', outcome: 'refused', reason: 'section_full' },
      { row: 0, intent_id: 'a', outcome: 'created', enrollment_id: 'e1' },
      {
        row: 1,
        intent_id: 'b',
        outcome: 'already_recorded',
        enrollment_id: 'e2',
      },
      {
        row: 3,
        intent_id: 'd',
        outcome: 'already_member',
        enrollment_id: 'e3',
      },
    ];
    const summary = summarizeMembershipBatch(outcomes);
    expect({
      created: summary.created,
      already_recorded: summary.already_recorded,
      already_member: summary.already_member,
      refused: summary.refused,
    }).toEqual({
      created: 1,
      already_recorded: 1,
      already_member: 1,
      refused: 1,
    });
    expect(summary.memberships.map((m) => m.row)).toEqual([0, 1, 2, 3]);
  });
});
