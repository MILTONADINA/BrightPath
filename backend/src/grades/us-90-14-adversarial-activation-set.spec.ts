import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { randomUUID, sign } from 'crypto';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  HOLDER,
  ISSUER,
  PREPARER,
  REQUEST,
  TENANT,
  first,
  issuanceFixture,
  pem,
  second,
  storedArtifactBytes,
} from './transcript-issuance-fixture.spec-helper';
import { TranscriptActivationEvidenceController } from './transcript-activation-evidence.controller';
import { TranscriptActivationEvidenceService } from './transcript-activation-evidence.service';
import { runIndependently } from './transcript-activation-evidence.helper';
import { GpaProjectionService } from './gpa-projection.service';
import { GpaRuleService } from './gpa-rule.service';
import { AcademicStandingDecisionController } from './academic-standing-decision.controller';
import { AcademicStandingDecisionService } from './academic-standing-decision.service';
import { AcademicStandingAppealController } from './academic-standing-appeal.controller';
import { AcademicStandingAppealService } from './academic-standing-appeal.service';
import { FileStandingAppealDto } from './dto/academic-standing-appeal.dto';
import {
  fakePrisma,
  makeTable,
} from './transcript-issuer-key-fake.spec-helper';
import type { Row } from './transcript-issuer-key-fake.spec-helper';
import { loadCompleteGpaRows } from './grades-complete-read.helper';

// FR-026: open the activation gate so these cases exercise issuance past it;
// fr-026-activation-gate.spec.ts proves the unmocked gate refuses.
jest.mock('./transcript-activation-gate.helper', () => ({
  ...jest.requireActual('./transcript-activation-gate.helper'),
  assertTranscriptActivationEvidenced: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./grades-read-authorization.helper', () => ({
  assertStudentGradeAccess: jest.fn().mockResolvedValue(undefined),
  gradeStaffSchoolWhere: jest.fn().mockResolvedValue({
    students: { school_id: 'school-1' },
  }),
}));
jest.mock('./grades-complete-read.helper', () => ({
  ...jest.requireActual('./grades-complete-read.helper'),
  loadCompleteGpaRows: jest.fn(),
}));

/**
 * US-90.14 (BP-BLUEPRINT-0594-AC-001): the adversarial set before activation. Each family
 * runs through the real services and controllers over migration-equivalent in-memory
 * tables, whose unique keys model the database constraints the races depend on. This is
 * an in-process model: it proves the services turn a lost race into one complete artifact
 * or an explicit conflict, not that a concurrent database run was recorded. The runtime
 * evidence report therefore keeps both race families not_evidenced and activation blocked.
 */

const TTL_ENV_NAMES = [
  'TRANSCRIPT_RETENTION_MS',
  'TRANSCRIPT_RETRIEVAL_TTL_MS',
];
const priorTtlEnv = new Map<string, string | undefined>();
beforeAll(() => {
  for (const name of TTL_ENV_NAMES) priorTtlEnv.set(name, process.env[name]);
  process.env.TRANSCRIPT_RETENTION_MS = String(14 * 24 * 60 * 60 * 1000);
  process.env.TRANSCRIPT_RETRIEVAL_TTL_MS = String(5 * 60 * 1000);
});
afterAll(() => {
  for (const [name, value] of priorTtlEnv) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

const as = (userId: string, roles: string[] = ['principal']) =>
  ({
    user: { sub: userId, tenant_id: TENANT },
    authorizedRoles: roles,
  }) as never;
const issueDto = () => ({
  intent_id: randomUUID(),
  issuer_id: ISSUER,
  requested_fields: ['learner_name', 'student_number'],
});

describe('US-90.14 (BP-BLUEPRINT-0594-AC-001) boundary, rounding, credit and scale cases pass independently, and activation stays blocked', () => {
  const service = new TranscriptActivationEvidenceService();
  const controller = new TranscriptActivationEvidenceController(service);

  it('US-90.14 each in-process family passes on its own and the race families keep activation blocked', async () => {
    const report = await controller.report();
    const byCode = new Map(report.cases.map((c) => [c.code, c.status]));
    for (const code of [
      'FR026.boundary.integer_and_decimal',
      'FR026.rounding.declared_stage_only',
      'FR026.credits.zero_or_missing',
      'FR026.scale.missing_or_withdrawn',
      'FR026.snapshot.replay_content_address',
      'FR026.signing.historical_key_verifies',
      'FR026.signing.substitution_and_tamper_refused',
      'FR026.signing.revocation_and_supersession_state',
    ]) {
      expect(byCode.get(code)).toBe('passed');
    }
    expect(report.status).toBe('blocked');
    expect(report.blocking.map((c) => c.status)).toEqual([
      'not_evidenced',
      'not_evidenced',
    ]);
  });

  it('BP-BLUEPRINT-0594-001 FR-026 the evidence set covers boundary, rounding, credit, scale, snapshot, signing and appeal families and no family is credited for another', async () => {
    const report = await controller.report();
    const codes = report.cases.map((c) => c.code);
    expect(new Set(codes).size).toBe(codes.length);
    const families = [
      'FR026.boundary',
      'FR026.rounding',
      'FR026.credits',
      'FR026.scale',
      'FR026.snapshot',
      'FR026.signing',
      'FR026.appeal',
    ];
    for (const family of families) {
      expect(codes.some((code) => code.startsWith(`${family}.`))).toBe(true);
    }
    const detail = (code: string) =>
      report.cases.find((c) => c.code === code)?.detail ?? '';
    expect(detail('FR026.boundary.integer_and_decimal')).toMatch(
      /11 endpoint inputs map as stated/,
    );
    expect(detail('FR026.rounding.declared_stage_only')).toMatch(
      /undeclared stays D/,
    );
    expect(detail('FR026.credits.zero_or_missing')).toMatch(/credits 3, GPA 4/);
    // Both race families are blocking, not credited by any passing in-process case.
    expect(report.blocking.map((c) => c.code).sort()).toEqual([
      'FR026.appeal.identity_conflict_and_publication_race',
      'FR026.snapshot.repeat_correction_race',
    ]);
  });

  it('BP-BLUEPRINT-0594-001 FR-027 every case states its expected result, signal, containment and operator and user recovery', async () => {
    const report = await controller.report();
    expect(report.cases.length).toBeGreaterThanOrEqual(10);
    for (const c of report.cases) {
      expect(c.expected.length).toBeGreaterThan(20);
      expect(c.signal).toMatch(/transcript-activation-evidence/);
      expect(c.containment).toMatch(/TRANSCRIPT\.ACTIVATION\.NOT_EVIDENCED/);
      expect(c.recovery.operator.length).toBeGreaterThan(10);
      expect(c.recovery.user.length).toBeGreaterThan(10);
    }
  });

  it('BP-BLUEPRINT-0594-001 US-90.14 the boundary, rounding, credit and scale cases pass one by one while issuance stays disabled until every case has passed', async () => {
    const report = await controller.report();
    const status = (code: string) =>
      report.cases.find((c) => c.code === code)?.status;
    for (const code of [
      'FR026.boundary.integer_and_decimal',
      'FR026.rounding.declared_stage_only',
      'FR026.credits.zero_or_missing',
      'FR026.scale.missing_or_withdrawn',
    ]) {
      expect(status(code)).toBe('passed');
    }
    expect(report.status).toBe('blocked');
    expect(report.issuance_enabled).toBe(false);
    expect(report.cases.every((c) => c.status === 'passed')).toBe(false);
  });

  it('US-90.14 a case that throws is its own failure and never masks or aborts another case', async () => {
    const results = await runIndependently([
      {
        code: 'case.a',
        run: () => ({ code: 'case.a', status: 'passed', detail: 'ok' }),
      },
      {
        code: 'case.b',
        run: () => {
          throw new RangeError('boom');
        },
      },
      {
        code: 'case.c',
        run: async () => ({ code: 'case.c', status: 'passed', detail: 'ok' }),
      },
    ]);
    expect(results.map((r) => [r.code, r.status])).toEqual([
      ['case.a', 'passed'],
      ['case.b', 'failed'],
      ['case.c', 'passed'],
    ]);
    // The failure carries the error class only, never its message or any data.
    expect(results[1].detail).toBe('case threw: RangeError');
  });
});

describe('US-90.14 snapshot races give one complete artifact or an explicit conflict', () => {
  const STUDENT = '30000000-0000-4000-8000-000000000031';
  const RULE = {
    publication_states: 'published',
    periods: 'all_terms',
    attempted_vs_earned: 'earned_credits',
    transfer: 'include',
    failed: 'include_zero',
    withdrawn: 'exclude',
    incomplete: 'exclude',
    repeats: 'latest_attempt',
    amnesty: 'none',
    programme_change: 'carry_forward',
    rounding: 'half_up_2dp',
  };
  const course = (id: string, grade: string) => ({
    id,
    grade,
    credits_earned: new Prisma.Decimal(3),
    semester_id: 'sem-1',
    courses: { credit_hours: 3 },
  });

  function gpaSetup() {
    const projections: Row[] = [];
    const db = fakePrisma({
      student_program_enrollments: {
        findFirst: jest.fn(async () => ({ id: 'enr' })),
      },
      gpa_rule_versions: {
        findFirst: jest.fn(async () => ({ version_no: 1, treatments: RULE })),
      },
      grading_scale_versions: {
        findFirst: jest.fn(async () => ({
          version_no: 1,
          spec: {
            bands: ['A', 'B'].map((label, index) => ({
              label,
              lower: '0',
              upper: '100',
              lower_inclusive: true,
              upper_inclusive: true,
              points: String(4 - index),
            })),
          },
        })),
      },
      gpa_projections: makeTable(projections, [
        (r, d) => r.tenant_id === d.tenant_id && r.intent_id === d.intent_id,
        (r, d) =>
          r.tenant_id === d.tenant_id &&
          r.student_id === d.student_id &&
          r.version_no === d.version_no,
      ]),
    });
    const audit = { logAwait: jest.fn(async () => undefined) };
    const service = new GpaProjectionService(
      db.client as never,
      audit as never,
      new GpaRuleService(db.client as never, audit as never),
    );
    return { service, projections };
  }

  it('US-90.14 a correction racing a publication yields one version and an explicit conflict; the retry supersedes it with lineage and no mixed rows', async () => {
    const { service, projections } = gpaSetup();
    // The first reader froze the original results; the racing reader froze a corrected set.
    // FR-027: each publication re-freezes its own source before appending, and each
    // reader's source is stable across its two reads, so the two generations reach the
    // append and race on the version: one wins, the other gets an explicit conflict.
    const original = [course('c-1', 'A'), course('c-2', 'B')];
    const corrected = [course('c-1', 'A'), course('c-2', 'A')];
    (loadCompleteGpaRows as jest.Mock)
      .mockResolvedValueOnce(original)
      .mockResolvedValueOnce(corrected)
      .mockResolvedValueOnce(original)
      .mockResolvedValueOnce(corrected);
    const settled = await Promise.allSettled([
      service.publish(TENANT, PREPARER, STUDENT, { intent_id: randomUUID() }),
      service.publish(TENANT, PREPARER, STUDENT, { intent_id: randomUUID() }),
    ]);
    expect(settled.map((s) => s.status)).toEqual(['fulfilled', 'rejected']);
    const loser = (settled[1] as PromiseRejectedResult).reason;
    expect(loser).toBeInstanceOf(ConflictException);
    expect((loser as ConflictException).message).toMatch(
      /concurrent GPA projection publication won the version/,
    );
    expect(projections).toHaveLength(1);
    expect(projections[0]).toMatchObject({ version_no: 1, supersedes: null });
    const originalAddress = projections[0].content_address;

    // Reconcile: the corrected set is appended as the next version naming the first.
    (loadCompleteGpaRows as jest.Mock)
      .mockResolvedValueOnce(corrected)
      .mockResolvedValueOnce(corrected);
    const retried = await service.publish(TENANT, PREPARER, STUDENT, {
      intent_id: randomUUID(),
    });
    expect(retried).toMatchObject({
      version_no: 2,
      supersedes: projections[0].id,
    });
    expect(projections[0].content_address).toBe(originalAddress);
    expect(projections).toHaveLength(2);
  });

  it('BP-BLUEPRINT-0594-001 FR-027 a source that changes during generation is refused as a mismatch and the last valid projection is kept without mixing cohorts', async () => {
    const { service, projections } = gpaSetup();
    const original = [course('c-1', 'A'), course('c-2', 'B')];
    const corrected = [course('c-1', 'A'), course('c-2', 'A')];
    (loadCompleteGpaRows as jest.Mock).mockReset();
    (loadCompleteGpaRows as jest.Mock).mockResolvedValue(original);
    const valid = await service.publish(TENANT, PREPARER, STUDENT, {
      intent_id: randomUUID(),
    });
    const kept = { ...projections[0] };

    // The two reads of one generation disagree: refused, nothing written.
    (loadCompleteGpaRows as jest.Mock).mockReset();
    (loadCompleteGpaRows as jest.Mock)
      .mockResolvedValueOnce(original)
      .mockResolvedValueOnce(corrected);
    await expect(
      service.publish(TENANT, PREPARER, STUDENT, { intent_id: randomUUID() }),
    ).rejects.toMatchObject({
      response: { code: 'GPA.PROJECTION.SOURCE_MISMATCH' },
    });
    expect(projections).toHaveLength(1);
    expect(projections[0]).toEqual(kept);
    expect(projections[0].id).toBe(valid.id);

    // Reconciled on a stable corrected source: a new version superseding the kept one.
    (loadCompleteGpaRows as jest.Mock).mockReset();
    (loadCompleteGpaRows as jest.Mock).mockResolvedValue(corrected);
    const next = await service.publish(TENANT, PREPARER, STUDENT, {
      intent_id: randomUUID(),
    });
    expect(next).toMatchObject({ version_no: 2, supersedes: valid.id });
  });

  it('US-90.14 a repeated publication of the same intent returns the one stored projection and writes nothing more', async () => {
    const { service, projections } = gpaSetup();
    (loadCompleteGpaRows as jest.Mock).mockResolvedValue([
      course('c-1', 'A'),
      course('c-2', 'B'),
    ]);
    const intent = randomUUID();
    const a = await service.publish(TENANT, PREPARER, STUDENT, {
      intent_id: intent,
    });
    const b = await service.publish(TENANT, PREPARER, STUDENT, {
      intent_id: intent,
    });
    expect(b.id).toBe(a.id);
    expect(projections).toHaveLength(1);
  });

  it('US-90.14 two issuances racing for one request leave one complete single-version artifact and an explicit conflict, or the same row for one intent', async () => {
    const env = await issuanceFixture();
    const settled = await Promise.allSettled([
      env.issueController.issue(REQUEST, issueDto(), env.as(HOLDER)),
      env.issueController.issue(REQUEST, issueDto(), env.as(HOLDER)),
    ]);
    expect(settled.map((s) => s.status)).toEqual(['fulfilled', 'rejected']);
    expect((settled[1] as PromiseRejectedResult).reason).toMatchObject({
      response: { code: 'TRANSCRIPT.ISSUANCE.CONCURRENT' },
    });
    expect(env.issuances).toHaveLength(1);
    expect(env.issuances[0]).toMatchObject({
      issuance_no: 1,
      supersedes: null,
    });

    const sameIntent = issueDto();
    const again = await issuanceFixture();
    const [x, y] = await Promise.all([
      again.issueController.issue(REQUEST, sameIntent, again.as(HOLDER)),
      again.issueController.issue(REQUEST, sameIntent, again.as(HOLDER)),
    ]);
    expect(y.id).toBe(x.id);
    expect(again.issuances).toHaveLength(1);
  });
});

describe('US-90.14 signing, rotation, revocation and supersession', () => {
  it('US-90.14 an issue signed by a substituted key is refused and writes nothing', async () => {
    // The signer holds the version-2 private key while version 1 is the registered key.
    const env = await issuanceFixture({
      signWith: async (_ref, bytes) => sign(null, bytes, second.privateKey),
    });
    await expect(
      env.issueController.issue(REQUEST, issueDto(), env.as(HOLDER)),
    ).rejects.toMatchObject({
      response: { code: 'TRANSCRIPT.SIGNATURE.INVALID' },
    });
    expect(env.issuances).toHaveLength(0);
  });

  it('US-90.14 a revoked latest key stops further issuance; the old bytes keep verifying cryptographically under their actual key version and are reported revoked', async () => {
    const env = await issuanceFixture();
    const original = await env.issueController.issue(
      REQUEST,
      issueDto(),
      env.as(HOLDER),
    );
    await env.keys.revoke(TENANT, HOLDER, ISSUER, 1, {
      intent_id: randomUUID(),
      reason: 'key compromise suspected',
    });
    await expect(
      env.issueController.issue(REQUEST, issueDto(), env.as(HOLDER)),
    ).rejects.toMatchObject({ response: { code: 'TRANSCRIPT.KEY.REVOKED' } });
    expect(env.issuances).toHaveLength(1);

    const record = await env.records.record(original.id, env.as(HOLDER));
    expect(record.verification).toMatchObject({
      key_version: 1,
      key_state: 'revoked',
      signature_valid: true,
    });
    // Recovery: a new authorized key version restores issuance for that issuer.
    await env.keys.register(TENANT, PREPARER, {
      intent_id: randomUUID(),
      issuer_id: ISSUER,
      public_key_pem: pem(second.publicKey),
      custody_ref: 'transcript.issuer.v2',
    });
    const recovered = await env.issueController.issue(
      REQUEST,
      issueDto(),
      env.as(HOLDER),
    );
    expect(recovered).toMatchObject({
      key_version: 2,
      supersedes: original.id,
    });
  });

  it('US-90.14 old bytes presented under a claimed later key version are refused as a substitution', async () => {
    const env = await issuanceFixture();
    const original = await env.issueController.issue(
      REQUEST,
      issueDto(),
      env.as(HOLDER),
    );
    await env.keys.register(TENANT, PREPARER, {
      intent_id: randomUUID(),
      issuer_id: ISSUER,
      public_key_pem: pem(second.publicKey),
      custody_ref: 'transcript.issuer.v2',
    });
    const claim = (keyVersion: number) =>
      env.verifier.verify(TENANT, {
        issuer_id: ISSUER,
        key_version: keyVersion,
        algorithm: 'ed25519',
        document_base64: storedArtifactBytes(
          env.issuances,
          original.id,
        ).toString('base64'),
        signature_base64: original.signature,
      });
    await expect(claim(1)).resolves.toMatchObject({
      verified: true,
      key_version: 1,
    });
    await expect(claim(2)).rejects.toMatchObject({
      response: { code: 'TRANSCRIPT.SIGNATURE.INVALID' },
    });
    expect(first.publicKey).toBeDefined();
  });
});

describe('US-90.14 appeal identity, conflict, exception and concurrent publication', () => {
  const SCHOOL = 'school-1';
  const STUDENT = '30000000-0000-4000-8000-000000000041';
  const DECIDER = 'principal-1';
  const FILER = 'registrar-1';
  const REVIEWER = 'dos-1';
  const STRANGER = 'registrar-9';
  const NOTICE = '2026-11-01T09:00:00.000Z';

  function appealSetup() {
    const decisions: Row[] = [];
    const appeals: Row[] = [];
    const db = fakePrisma({
      students: makeTable([
        {
          id: STUDENT,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          profile_id: null,
          deleted_at: null,
        },
      ]),
      user_roles: makeTable([
        {
          user_id: DECIDER,
          tenant_id: TENANT,
          role: 'principal',
          organization_id: SCHOOL,
        },
        {
          user_id: FILER,
          tenant_id: TENANT,
          role: 'registrar',
          organization_id: SCHOOL,
        },
        {
          user_id: REVIEWER,
          tenant_id: TENANT,
          role: 'director_of_studies',
          organization_id: SCHOOL,
        },
        {
          user_id: STRANGER,
          tenant_id: TENANT,
          role: 'registrar',
          organization_id: 'school-2',
        },
      ]),
      academic_standing_decisions: makeTable(
        decisions,
        [
          (r, d) => r.tenant_id === d.tenant_id && r.intent_id === d.intent_id,
          (r, d) =>
            r.tenant_id === d.tenant_id &&
            r.student_id === d.student_id &&
            r.decision_no === d.decision_no,
        ],
        (row) => {
          row.decided_at = new Date();
        },
      ),
      academic_standing_appeals: makeTable(appeals, [
        (r, d) => r.tenant_id === d.tenant_id && r.intent_id === d.intent_id,
        (r, d) =>
          d.kind === 'filed' &&
          r.kind === 'filed' &&
          r.decision_id === d.decision_id,
        (r, d) =>
          d.kind === 'outcome' &&
          r.kind === 'outcome' &&
          r.appeal_id === d.appeal_id,
      ]),
    });
    const audit = { logAwait: jest.fn(async () => undefined) };
    return {
      db,
      decisions,
      appeals,
      standing: new AcademicStandingDecisionController(
        new AcademicStandingDecisionService(db.client as never, audit as never),
      ),
      appeal: new AcademicStandingAppealController(
        new AcademicStandingAppealService(db.client as never, audit as never),
      ),
    };
  }

  const decisionDto = (
    appealDeadline: string,
    over: Record<string, unknown> = {},
  ) =>
    ({
      intent_id: randomUUID(),
      student_id: STUDENT,
      standing_code: 'probation',
      programme_rule_ref: 'BSc-2026-rule-4',
      evidence_ref: 'senate-minute-2026-10-30',
      reason: 'Two consecutive terms below the programme minimum',
      notice_issued_at: NOTICE,
      appeal_deadline: appealDeadline,
      ...over,
    }) as never;
  const FUTURE = '2999-01-01T00:00:00.000Z';
  const PAST = '2026-11-02T09:00:00.000Z';
  const outcomeDto = (over: Record<string, unknown> = {}) =>
    ({
      intent_id: randomUUID(),
      outcome: 'overturned',
      reason: 'Evidence was not considered at the decision',
      ...over,
    }) as never;

  it('US-90.14 swapped identity, claimed exception and conflicted reviewer are each refused with nothing invented', async () => {
    const env = appealSetup();
    const late = await env.standing.decide(
      decisionDto(PAST),
      as(DECIDER, ['principal']),
    );

    // Swapped identity: a registrar of another school is not current staff here.
    await expect(
      env.appeal.file(
        late.id,
        { intent_id: randomUUID() } as never,
        as(STRANGER, ['registrar']),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    // A deadline exception with no reason, and one claimed by the decider, are refused.
    await expect(
      env.appeal.file(
        late.id,
        { intent_id: randomUUID() } as never,
        as(FILER, ['registrar']),
      ),
    ).rejects.toMatchObject({
      response: { code: 'STANDING.APPEAL.DEADLINE_PASSED' },
    });
    await expect(
      env.appeal.file(
        late.id,
        {
          intent_id: randomUUID(),
          deadline_exception_reason: 'hospitalised',
        } as never,
        as(DECIDER, ['principal']),
      ),
    ).rejects.toMatchObject({
      response: { code: 'APPEAL.EXCEPTION.CONFLICT' },
    });
    expect(env.appeals).toHaveLength(0);

    // A recorded exception filed by another identity is admitted; its filer cannot decide it.
    const filed = await env.appeal.file(
      late.id,
      {
        intent_id: randomUUID(),
        deadline_exception_reason: 'hospitalised',
      } as never,
      as(FILER, ['registrar']),
    );
    expect(filed).toMatchObject({ filed_after_deadline: true, kind: 'filed' });
    await expect(
      env.appeal.decide(filed.id, outcomeDto(), as(FILER, ['registrar'])),
    ).rejects.toMatchObject({ response: { code: 'APPEAL.REVIEWER.CONFLICT' } });
    await expect(
      env.appeal.decide(filed.id, outcomeDto(), as(DECIDER, ['principal'])),
    ).rejects.toMatchObject({ response: { code: 'APPEAL.REVIEWER.CONFLICT' } });
    expect(env.appeals).toHaveLength(1);
  });

  it('US-90.14 an outcome racing a new standing publication keeps the original decision, binds to it, and admits exactly one immutable outcome', async () => {
    const env = appealSetup();
    const original = await env.standing.decide(
      decisionDto(FUTURE),
      as(DECIDER, ['principal']),
    );
    const filed = await env.appeal.file(
      original.id,
      { intent_id: randomUUID() } as never,
      as(FILER, ['registrar']),
    );

    const settled = await Promise.allSettled([
      env.appeal.decide(
        filed.id,
        outcomeDto(),
        as(REVIEWER, ['director_of_studies']),
      ),
      env.appeal.decide(
        filed.id,
        outcomeDto({ outcome: 'upheld', reason: 'Decision stands' }),
        as(REVIEWER, ['director_of_studies']),
      ),
      env.standing.decide(
        decisionDto(FUTURE, {
          standing_code: 'support_action',
          reason: 'New term review',
        }),
        as(DECIDER, ['principal']),
      ),
    ]);
    expect(settled.map((s) => s.status)).toEqual([
      'fulfilled',
      'rejected',
      'fulfilled',
    ]);
    expect((settled[1] as PromiseRejectedResult).reason).toBeInstanceOf(
      ConflictException,
    );

    const outcomes = env.appeals.filter((row) => row.kind === 'outcome');
    expect(outcomes).toHaveLength(1);
    // The outcome stays bound to the decision that was appealed, not to the newer one.
    expect(outcomes[0]).toMatchObject({
      decision_id: original.id,
      appeal_id: filed.id,
    });
    // The original decision is retained unchanged; the standing is the newer decision and
    // no approval was invented for it.
    expect(env.decisions).toHaveLength(2);
    expect(env.decisions[0]).toMatchObject({
      id: original.id,
      decision_no: 1,
      standing_code: 'probation',
    });
    const projection = await env.standing.standing(
      STUDENT,
      as(DECIDER, ['principal']),
    );
    expect(projection.academic_standing).toBe('support_action');
    expect(
      env.appeals.filter((row) => row.decision_id !== original.id),
    ).toEqual([]);
  });

  it('BP-BLUEPRINT-0594-001 FR-028 substituted issuer authority cannot validate a current issue, history keeps its actual key, and an appeal admits only the permitted identity and an independent reviewer', async () => {
    // Issuer authority: a substituted signing key is refused; a revoked key blocks issuance
    // while the historical bytes keep their actual key version.
    const bad = await issuanceFixture({
      signWith: async (_ref, bytes) => sign(null, bytes, second.privateKey),
    });
    await expect(
      bad.issueController.issue(REQUEST, issueDto(), bad.as(HOLDER)),
    ).rejects.toMatchObject({
      response: { code: 'TRANSCRIPT.SIGNATURE.INVALID' },
    });
    const good = await issuanceFixture();
    const issued = await good.issueController.issue(
      REQUEST,
      issueDto(),
      good.as(HOLDER),
    );
    await good.keys.revoke(TENANT, HOLDER, ISSUER, 1, {
      intent_id: randomUUID(),
      reason: 'verification mismatch',
    });
    await expect(
      good.issueController.issue(REQUEST, issueDto(), good.as(HOLDER)),
    ).rejects.toMatchObject({ response: { code: 'TRANSCRIPT.KEY.REVOKED' } });
    const history = await good.records.record(issued.id, good.as(HOLDER));
    expect(history.verification).toMatchObject({
      key_version: 1,
      key_state: 'revoked',
    });

    // Appeal: only the current permitted identity files and an independent reviewer decides.
    const env = appealSetup();
    const decision = await env.standing.decide(
      decisionDto(FUTURE),
      as(DECIDER, ['principal']),
    );
    await expect(
      env.appeal.file(
        decision.id,
        { intent_id: randomUUID() } as never,
        as(STRANGER, ['registrar']),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    const filed = await env.appeal.file(
      decision.id,
      { intent_id: randomUUID() } as never,
      as(FILER, ['registrar']),
    );
    await expect(
      env.appeal.decide(filed.id, outcomeDto(), as(FILER, ['registrar'])),
    ).rejects.toMatchObject({ response: { code: 'APPEAL.REVIEWER.CONFLICT' } });
    const outcome = await env.appeal.decide(
      filed.id,
      outcomeDto(),
      as(REVIEWER, ['director_of_studies']),
    );
    expect(outcome).toMatchObject({ kind: 'outcome', appeal_id: filed.id });
    expect(outcome.reason).toBeTruthy();
    await expect(
      env.appeal.decide(
        filed.id,
        outcomeDto(),
        as(REVIEWER, ['director_of_studies']),
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('US-90.14 a client-supplied identity or outcome field outside the filing contract is refused', async () => {
    const dto = plainToInstance(FileStandingAppealDto, {
      intent_id: randomUUID(),
      actor_id: 'someone-else',
      outcome: 'overturned',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property)).toEqual(
      expect.arrayContaining(['actor_id', 'outcome']),
    );
  });
});
