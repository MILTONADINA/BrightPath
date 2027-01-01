import { ForbiddenException } from '@nestjs/common';
import {
  learnerId,
  seedLearner,
  seedProgramme,
} from './programme-enrolment.spec-helper';
// INV-VERIFY-024-CLASS: Enumerates every tertiary controller and asserts none accepts an admission number as a route input.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { TertiaryEnrolDto } from './dto/tertiary-enrolment.dto';
import { tertiaryClock } from './tertiary-db.helper';
import { TertiaryEnrolmentService } from './tertiary-enrolment.service';
import {
  admissionIdentifierAllowed,
  formatAdmissionIdentifier,
  schoolLocalYear,
} from './tertiary-identifier.helper';
import { TertiaryIdentifierService } from './tertiary-identifier.service';
import {
  ACTOR,
  POLICY_BODIES,
  SCHOOL,
  SIBLING_SCHOOL,
  TENANT,
  actorFor,
  makeWorld,
} from './tertiary.spec-helper';

const NOW = new Date('2026-06-15T10:00:00Z');
const code = (c: ErrorCode) => ({ response: { code: c } });

function setup(
  policies: Parameters<ReturnType<typeof makeWorld>['seedPolicies']>[0] = [
    'programme',
    'fee',
    'accommodation',
    'admission_number_format',
  ],
) {
  const w = makeWorld();
  w.seedPolicies(policies);
  const offering = seedProgramme(w);
  const identifiers = new TertiaryIdentifierService(w.prisma, w.audit as never);
  const enrolments = new TertiaryEnrolmentService(
    w.prisma,
    w.audit as never,
    identifiers,
  );
  const seedCase = (
    n: number,
    status = 'OFFER_ACCEPTED',
    evidence_status = 'VALID',
  ) =>
    w.db.seed('tertiary_admission_cases', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      offering_id: offering.id,
      applicant_ref: seedLearner(w, n),
      applicant_user_id: null,
      declared_conflict_user_ids: [],
      status,
      version: 3,
      evidence_status,
      evidence: [
        {
          evidence_id: 'e',
          kind: 'k',
          sha256: 'a'.repeat(64),
          fields: { nationality: 'KE', department: 'LAW' },
        },
      ],
      submitted_by: ACTOR,
      intent_id: `intent-case-${n}`,
    }).id as string;
  const enrol = (caseId: string, n: number, who = w.actor) =>
    enrolments.enrol(who, {
      organization_id: SCHOOL,
      case_id: caseId,
      learner_ref: learnerId(n),
      intent_id: `intent-enrol-${n}`,
    });
  return { w, offering, identifiers, enrolments, seedCase, enrol };
}

describe('FR-007 / US-84.6 BP-BLUEPRINT-0547-001: server-allocated, non-secret admission identifiers', () => {
  beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW));
  afterEach(() => jest.restoreAllMocks());

  it('FR-007: the format is a versioned namespace, a school-local year and an opaque sequence - and receives no learner attribute', () => {
    const format = {
      namespace: 'ABC',
      include_year: true,
      sequence_pad: 6,
      separator: '/',
    };
    expect(formatAdmissionIdentifier(format, 42, 2026)).toBe('ABC/2026/000042');
    expect(
      formatAdmissionIdentifier(
        { ...format, include_year: false, separator: '-' },
        7,
        2026,
      ),
    ).toBe('ABC-000007');
    // Structurally nothing but (format, sequence, year) can reach the identifier.
    expect(formatAdmissionIdentifier.length).toBe(3);
    // 2026-12-31T22:30Z is already 2027 in a +03:00 school.
    expect(
      schoolLocalYear(new Date('2026-12-31T22:30:00Z'), 'Africa/Nairobi'),
    ).toBe(2027);
    expect(schoolLocalYear(new Date('2026-12-31T22:30:00Z'), 'UTC')).toBe(2026);
    expect(admissionIdentifierAllowed({ state: 'COMMITTED' }, format)).toBe(
      true,
    );
    expect(admissionIdentifierAllowed({ state: 'PENDING' }, format)).toBe(
      false,
    );
    expect(admissionIdentifierAllowed(null, format)).toBe(false);
    expect(admissionIdentifierAllowed({ state: 'COMMITTED' }, null)).toBe(
      false,
    );
  });

  it('FR-007: a client-supplied admission number is refused at the contract (whitelist), the server allocates it', async () => {
    const dto = plainToInstance(TertiaryEnrolDto, {
      organization_id: SCHOOL,
      case_id: '99999999-9999-4999-8999-999999999999',
      learner_ref: 'l-1',
      intent_id: 'intent-x',
      admission_number: 'CLIENT-1',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property)).toContain('admission_number');
  });

  it('FR-007: an enrolment that has not committed is refused an admission number', async () => {
    const s = setup();
    const caseId = s.seedCase(1, 'OFFERED');
    await expect(s.enrol(caseId, 1)).rejects.toMatchObject(
      code(ErrorCode.TERTIARY_STATE_CONFLICT),
    );
    await expect(s.enrol(caseId, 1)).rejects.toMatchObject({
      provenNoEffect: true,
    });
    await expect(
      s.identifiers.allocateFor(
        s.w.actor,
        '99999999-9999-4999-8999-999999999999',
        { organization_id: SCHOOL, intent_id: 'intent-alloc-0' },
      ),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_ENROLMENT_NOT_COMMITTED));
    expect(s.w.db.rows('tertiary_admission_identifiers')).toHaveLength(0);
    expect(s.w.db.rows('tertiary_admission_sequences')).toHaveLength(0);
  });

  it('FR-007: after the enrolment commits the number is allocated once and a replay returns the same identifier', async () => {
    const s = setup();
    const caseId = s.seedCase(1);
    const first = await s.enrol(caseId, 1);
    expect(first).toMatchObject({
      state: 'COMMITTED',
      admission_number: 'ABC/2026/000001',
      identifier_pending: false,
      replayed: false,
    });
    const replay = await s.enrol(caseId, 1);
    expect(s.w.db.rows('student_program_enrollments')).toMatchObject([
      {
        student_id: learnerId(1),
        status: 'active',
        tertiary_enrolment_id: first.id,
      },
    ]);
    expect(replay).toMatchObject({
      id: first.id,
      admission_number: 'ABC/2026/000001',
      replayed: true,
    });
    const again = await s.identifiers.allocateFor(s.w.actor, first.id, {
      organization_id: SCHOOL,
      intent_id: 'intent-alloc-1',
    });
    expect(again).toMatchObject({
      admission_number: 'ABC/2026/000001',
      replayed: true,
    });
    expect(s.w.db.rows('tertiary_admission_identifiers')).toHaveLength(1);
    expect(s.w.db.rows('tertiary_admission_sequences')[0].next_value).toBe(2);
    expect(
      s.w.db.auditCalls.some(
        (c) =>
          c.params.resourceType === 'tertiary_admission_identifier' &&
          c.opts?.tx !== undefined,
      ),
    ).toBe(true);
  });

  it('SC-005 US-84.6: concurrent allocation of many enrolments yields distinct identifiers with no gaps', async () => {
    const s = setup();
    const enrolmentIds = Array.from(
      { length: 60 },
      (_, n) =>
        s.w.db.seed('tertiary_enrolments', {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          case_id: s.seedCase(n + 100),
          learner_ref: learnerId(n + 100),
          state: 'COMMITTED',
          enrolled_by: ACTOR,
          intent_id: `intent-seed-enrol-${n}`,
        }).id as string,
    );
    const out = await Promise.all(
      enrolmentIds.map((id, n) =>
        s.identifiers.allocateFor(s.w.actor, id, {
          organization_id: SCHOOL,
          intent_id: `intent-alloc-c-${n}`,
        }),
      ),
    );
    const numbers = out.map((o) => o.admission_number);
    expect(new Set(numbers).size).toBe(60);
    const seq = s.w.db
      .rows('tertiary_admission_identifiers')
      .map((r) => r.sequence_value as number)
      .sort((a, b) => a - b);
    expect(seq).toEqual(Array.from({ length: 60 }, (_, i) => i + 1));
    // Every identifier is namespace/year/sequence and nothing else (no sensitive attribute).
    for (const n of numbers) expect(n).toMatch(/^ABC\/2026\/\d{6}$/);
  });

  it('US-84.6: changing nationality or department later never changes or re-derives the identifier', async () => {
    const s = setup();
    const caseId = s.seedCase(1);
    const first = await s.enrol(caseId, 1);
    const row = s.w.db.rows('tertiary_admission_cases')[0];
    (row.evidence as Array<{ fields: Record<string, string> }>)[0].fields = {
      nationality: 'NG',
      department: 'MEDICINE',
    };
    const replay = await s.enrol(caseId, 1);
    expect(replay.admission_number).toBe(first.admission_number);
    expect(first.admission_number).not.toMatch(/KE|NG|LAW|MEDICINE/);
  });

  it('FR-007: a new format version starts its own school-scoped sequence and never rewrites an issued number', async () => {
    const s = setup();
    const a = await s.enrol(s.seedCase(1), 1);
    s.w.db
      .rows('tertiary_policy_versions')
      .find((p) => p.policy_kind === 'admission_number_format')!.status =
      'superseded';
    s.w.db.seed('tertiary_policy_versions', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      policy_kind: 'admission_number_format',
      version_no: 2,
      status: 'published',
      body: {
        ...POLICY_BODIES.admission_number_format,
        namespace: 'XYZ',
        include_year: false,
        separator: '-',
      },
      published_by: ACTOR,
      intent_id: 'intent-format-v2',
    });
    const b = await s.enrol(s.seedCase(2), 2);
    expect(b).toMatchObject({ admission_number: 'XYZ-000001' });
    expect(
      s.w.db
        .rows('tertiary_admission_identifiers')
        .map((r) => [r.format_version, r.admission_number]),
    ).toEqual([
      ['v1', a.admission_number],
      ['v2', 'XYZ-000001'],
    ]);
  });

  it('J094-AC3 never releases the request after membership committed', async () => {
    const s = setup();
    const id = s.seedCase(1);
    jest
      .spyOn(s.identifiers, 'allocate')
      .mockRejectedValueOnce(
        Object.assign(new ForbiddenException(), { provenNoEffect: true }),
      );
    const refused = s.enrol(id, 1);
    await expect(refused).rejects.toBeInstanceOf(ForbiddenException);
    await expect(refused).rejects.not.toHaveProperty('provenNoEffect');
    expect(s.w.db.rows('student_program_enrollments')).toHaveLength(1);
    await expect(s.enrol(id, 1)).resolves.toMatchObject({ replayed: true });
    expect(s.w.db.rows('tertiary_admission_identifiers')).toHaveLength(1);
  });

  it('FR-007: without an approved format the enrolment stands with the number pending, and a later retry allocates it', async () => {
    const s = setup(['programme', 'fee', 'accommodation']);
    const first = await s.enrol(s.seedCase(1), 1);
    expect(first).toMatchObject({
      state: 'COMMITTED',
      admission_number: null,
      identifier_pending: true,
    });
    await expect(
      s.identifiers.allocateFor(s.w.actor, first.id, {
        organization_id: SCHOOL,
        intent_id: 'intent-alloc-p',
      }),
    ).rejects.toMatchObject({
      response: {
        code: ErrorCode.TERTIARY_POLICY_MISSING,
        details: { policy: 'admission_number_format' },
      },
    });
    s.w.seedPolicy('admission_number_format');
    const retry = await s.identifiers.allocateFor(s.w.actor, first.id, {
      organization_id: SCHOOL,
      intent_id: 'intent-alloc-p2',
    });
    expect(retry.admission_number).toBe('ABC/2026/000001');
  });

  it('FR-007: enrolment needs programme, fee and accommodation policies naming the missing one, and an accepted valid-evidence offer', async () => {
    const s = setup(['programme', 'accommodation', 'admission_number_format']);
    await expect(s.enrol(s.seedCase(1), 1)).rejects.toMatchObject({
      response: {
        code: ErrorCode.TERTIARY_POLICY_MISSING,
        details: { policy: 'fee' },
      },
    });
    const ok = setup();
    await expect(
      ok.enrol(ok.seedCase(1, 'OFFER_ACCEPTED', 'INVALIDATED'), 1),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_STATE_CONFLICT));
  });

  it('FR-007: numbers are school-scoped and another school cannot allocate for this enrolment', async () => {
    const s = setup();
    const first = await s.enrol(s.seedCase(1), 1);
    await expect(
      s.identifiers.allocateFor(actorFor([SIBLING_SCHOOL]), first.id, {
        organization_id: SIBLING_SCHOOL,
        intent_id: 'intent-alloc-s',
      }),
    ).rejects.toMatchObject(code(ErrorCode.TERTIARY_ENROLMENT_NOT_COMMITTED));
  });

  it('FR-007: possessing or guessing an admission number authenticates nobody - no tertiary route accepts one', () => {
    const dir = __dirname;
    const controllers = readdirSync(dir).filter((f) =>
      f.endsWith('.controller.ts'),
    );
    expect(controllers.length).toBeGreaterThan(0);
    for (const file of controllers) {
      const source = readFileSync(join(dir, file), 'utf8');
      expect(source).not.toMatch(
        /@(Param|Query|Headers?)\(\s*['"][a-zA-Z_]*admission[a-zA-Z_]*['"]/i,
      );
      expect(source).not.toMatch(/admission_number|admissionNumber/);
    }
  });

  describe('allocation races and unusable formats', () => {
    beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW));
    afterEach(() => jest.restoreAllMocks());
    const unique = () =>
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
      });
    const alloc = (s: ReturnType<typeof setup>, id: string, n = 1) =>
      s.identifiers.allocateFor(s.w.actor, id, {
        organization_id: SCHOOL,
        intent_id: `intent-alloc-r${n}`,
      });

    it('refuses an unusable admission number format policy and allocates nothing', async () => {
      const s = setup(['programme', 'fee', 'accommodation']);
      const first = await s.enrol(s.seedCase(1), 1);
      s.w.seedPolicy('admission_number_format', { not: 'a format' } as never);
      await expect(alloc(s, first.id)).rejects.toMatchObject({
        response: {
          code: ErrorCode.TERTIARY_POLICY_INVALID,
          details: { policy: 'admission_number_format' },
        },
      });
      expect(s.w.db.rows('tertiary_admission_identifiers')).toHaveLength(0);
    });

    /** The memory client is a Proxy, so overrides wrap it rather than spy on it. */
    const wrap = (base: object, over: Record<string, unknown>): never =>
      new Proxy(
        {},
        {
          get: (_t, n: string) =>
            n in over ? over[n] : (base as Record<string, unknown>)[n],
        },
      ) as never;
    const withPrisma = (
      s: ReturnType<typeof setup>,
      over: Record<string, unknown>,
    ) =>
      new TertiaryIdentifierService(wrap(s.w.prisma, over), s.w.audit as never);
    const allocWith = (
      svc: TertiaryIdentifierService,
      s: ReturnType<typeof setup>,
      id: string,
      n: number,
    ) =>
      svc.allocateFor(s.w.actor, id, {
        organization_id: SCHOOL,
        intent_id: `intent-alloc-w${n}`,
      });

    it('a lost unique race with no stored identifier is a state conflict; any other error propagates', async () => {
      const s = setup(['programme', 'fee', 'accommodation']);
      const first = await s.enrol(s.seedCase(1), 1);
      s.w.seedPolicy('admission_number_format');
      const tx = jest
        .fn((work: (tx: object) => Promise<object>) =>
          s.w.prisma.$transaction(work),
        )
        .mockRejectedValueOnce(unique());
      const svc = withPrisma(s, { $transaction: tx });
      await expect(allocWith(svc, s, first.id, 1)).rejects.toMatchObject(
        code(ErrorCode.TERTIARY_STATE_CONFLICT),
      );
      const boom = new Error('db down');
      tx.mockRejectedValueOnce(boom);
      await expect(allocWith(svc, s, first.id, 2)).rejects.toBe(boom);
      expect(s.w.db.rows('tertiary_admission_identifiers')).toHaveLength(0);
    });

    it('a lost unique race whose winner stored the identifier replays it', async () => {
      const s = setup(['programme', 'fee', 'accommodation']);
      const first = await s.enrol(s.seedCase(1), 1);
      s.w.seedPolicy('admission_number_format');
      const winner = await alloc(s, first.id);
      const real = s.w.prisma.tertiary_admission_identifiers;
      const findFirst = jest
        .fn()
        .mockResolvedValueOnce(null)
        .mockImplementation((a: never) => real.findFirst(a));
      const svc = withPrisma(s, {
        tertiary_admission_identifiers: wrap(real, { findFirst }),
        $transaction: (work: (tx: object) => Promise<object>) =>
          s.w.prisma.$transaction((tx) =>
            work(
              wrap(tx, {
                tertiary_admission_identifiers: wrap(real, {
                  findFirst,
                  create: jest.fn().mockRejectedValueOnce(unique()),
                }),
              }),
            ),
          ),
      });
      await expect(allocWith(svc, s, first.id, 2)).resolves.toMatchObject({
        admission_number: winner.admission_number,
        replayed: true,
      });
      expect(findFirst).toHaveBeenCalledTimes(2);
    });

    it('a racing sequence-row create re-reads the winner and keeps numbering gap-free', async () => {
      const s = setup(['programme', 'fee', 'accommodation']);
      const a = await s.enrol(s.seedCase(1), 1);
      const b = await s.enrol(s.seedCase(2), 2);
      const c = await s.enrol(s.seedCase(3), 3);
      s.w.seedPolicy('admission_number_format');
      await alloc(s, a.id);
      const real = s.w.prisma.tertiary_admission_sequences;
      const findFirst = jest
        .fn()
        .mockResolvedValueOnce(null)
        .mockImplementation((x: never) => real.findFirst(x));
      const create = jest.fn().mockRejectedValueOnce(unique());
      const svc = withPrisma(s, {
        $transaction: (
          work: (tx: Prisma.TransactionClient) => Promise<unknown>,
        ) =>
          s.w.prisma.$transaction((tx) =>
            work(
              wrap(tx, {
                tertiary_admission_sequences: wrap(real, { findFirst, create }),
              }),
            ),
          ),
      });
      await expect(allocWith(svc, s, b.id, 2)).resolves.toMatchObject({
        admission_number: 'ABC/2026/000002',
      });
      expect(create).toHaveBeenCalledTimes(1);
      const boom = new Error('db down');
      findFirst.mockResolvedValueOnce(null);
      create.mockRejectedValueOnce(boom);
      await expect(allocWith(svc, s, c.id, 3)).rejects.toBe(boom);
    });
  });
});
