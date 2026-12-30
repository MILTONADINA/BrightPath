import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertCurrentBasis,
  assertDeciderNotConflicted,
  assertHumanReasonBasis,
  evaluateCandidates,
  loadDecidableApplication,
  reasonRestsOnScore,
  scoreEvidenceRecord,
} from './admissions-decision-helper';
import { RecordDecisionDto } from './dto/record-decision.dto';

// FR-004 (BP-ADMISSION-DECIDE-001) decision hardening: decision-time conflict of
// interest, stale capacity/policy basis, score as evidence only and duplicate
// candidate flags. The helpers run against a minimal in-memory reader that
// honours tenant and school predicates, so a foreign row never counts.

type Row = Record<string, unknown>;

const TENANT = '10000000-0000-4000-8000-0000000f0401';
const OTHER_TENANT = '10000000-0000-4000-8000-0000000f0402';
const SCHOOL = '20000000-0000-4000-8000-0000000f0401';
const SIBLING_SCHOOL = '20000000-0000-4000-8000-0000000f0402';
const APPLICATION = '30000000-0000-4000-8000-0000000f0401';
const DECIDER = '50000000-0000-4000-8000-0000000f0401';
const CAPACITY_V1 = '60000000-0000-4000-8000-0000000f0401';
const CAPACITY_V2 = '60000000-0000-4000-8000-0000000f0402';
const POLICY_V1 = '70000000-0000-4000-8000-0000000f0401';
const POLICY_V2 = '70000000-0000-4000-8000-0000000f0402';

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, value]) => row[key] === value);
}

function versioned(rows: Row[]) {
  return {
    findFirst: jest.fn(async (args: { where?: Row; orderBy?: Row }) => {
      const found = rows.filter((row) => matches(row, args.where));
      if (args.orderBy?.version === 'desc') {
        found.sort((a, b) => Number(b.version) - Number(a.version));
      }
      return found[0] ?? null;
    }),
  };
}

function reader(seed: { capacity?: Row[]; policy?: Row[]; reviews?: Row[] }) {
  const capacity = seed.capacity ?? [
    {
      id: CAPACITY_V1,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      programme_id: 'p1',
      period_id: 't1',
      version: 1,
    },
  ];
  const policy = seed.policy ?? [
    {
      id: POLICY_V1,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      policy_kind: 'ADMISSION_CRITERIA',
      version: 1,
    },
  ];
  return {
    admission_capacity_versions: versioned(capacity),
    admission_policy_versions: versioned(policy),
    admission_reviews: versioned(seed.reviews ?? []),
  };
}

const BASE = {
  application_version: 3,
  capacity_version_id: CAPACITY_V1,
  policy_version_id: POLICY_V1,
};

const SCOPE = { tenantId: TENANT, organizationId: SCHOOL };

async function codeOf(promise: Promise<unknown>): Promise<string | null> {
  try {
    await promise;
    return null;
  } catch (error) {
    return error instanceof DomainException ? error.code : String(error);
  }
}

function syncCode(fn: () => void): string | null {
  try {
    fn();
    return null;
  } catch (error) {
    return error instanceof DomainException ? error.code : String(error);
  }
}

function validate(body: Row): Promise<unknown> {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }).transform(body, { type: 'body', metatype: RecordDecisionDto });
}

function body(over: Row = {}): Row {
  return {
    intent_id: 'intent-fr004-hardening',
    organization_id: SCHOOL,
    outcome: 'REJECT',
    reasons: ['Does not meet published criterion 3.2'],
    base_versions: { ...BASE },
    conflict_declaration: false,
    ...over,
  };
}

describe('FR-004 decision conflict, staleness and score-as-evidence', () => {
  describe('decision-time conflict of interest', () => {
    const scope = {
      tenantId: TENANT,
      organizationId: SCHOOL,
      applicationId: APPLICATION,
      deciderId: DECIDER,
    };

    it('denies a declared conflict with the review conflict code (403) before reading anything', async () => {
      const r = reader({});
      expect(
        await codeOf(assertDeciderNotConflicted(r as never, scope, true)),
      ).toBe(ErrorCode.ADMISSIONS_REVIEW_CONFLICT_DECLARED);
      expect(r.admission_reviews.findFirst).not.toHaveBeenCalled();
    });

    it('denies by default when the declaration is missing', async () => {
      expect(
        await codeOf(
          assertDeciderNotConflicted(
            reader({}) as never,
            scope,
            undefined as unknown as boolean,
          ),
        ),
      ).toBe(ErrorCode.ADMISSIONS_REVIEW_CONFLICT_DECLARED);
    });

    it('denies a conflict already on record for this decider, application, tenant and school only', async () => {
      const conflicted = {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        application_id: APPLICATION,
        reviewer_id: DECIDER,
        conflict_declared: true,
      };
      expect(
        await codeOf(
          assertDeciderNotConflicted(
            reader({ reviews: [conflicted] }) as never,
            scope,
            false,
          ),
        ),
      ).toBe(ErrorCode.ADMISSIONS_REVIEW_CONFLICT_DECLARED);

      // The same record in another tenant or school is not this decider's conflict.
      for (const foreign of [
        { ...conflicted, tenant_id: OTHER_TENANT },
        { ...conflicted, organization_id: SIBLING_SCHOOL },
      ]) {
        await expect(
          assertDeciderNotConflicted(
            reader({ reviews: [foreign] }) as never,
            scope,
            false,
          ),
        ).resolves.toBeUndefined();
      }
    });
  });

  describe('current capacity and policy basis', () => {
    it('accepts the latest versions and returns them for the immutable record', async () => {
      await expect(
        assertCurrentBasis(reader({}) as never, SCOPE, BASE),
      ).resolves.toEqual({
        application_version: 3,
        capacity_version_id: CAPACITY_V1,
        capacity_version: 1,
        policy_version_id: POLICY_V1,
        policy_version: 1,
      });
    });

    it('refuses a superseded capacity version as STALE_CAPACITY', async () => {
      const r = reader({
        capacity: [
          {
            id: CAPACITY_V1,
            tenant_id: TENANT,
            organization_id: SCHOOL,
            programme_id: 'p1',
            period_id: 't1',
            version: 1,
          },
          {
            id: CAPACITY_V2,
            tenant_id: TENANT,
            organization_id: SCHOOL,
            programme_id: 'p1',
            period_id: 't1',
            version: 2,
          },
        ],
      });
      expect(await codeOf(assertCurrentBasis(r as never, SCOPE, BASE))).toBe(
        ErrorCode.ADMISSIONS_DECISION_STALE_CAPACITY,
      );
    });

    it('ignores a newer version of another programme/period', async () => {
      const r = reader({
        capacity: [
          {
            id: CAPACITY_V1,
            tenant_id: TENANT,
            organization_id: SCHOOL,
            programme_id: 'p1',
            period_id: 't1',
            version: 1,
          },
          {
            id: CAPACITY_V2,
            tenant_id: TENANT,
            organization_id: SCHOOL,
            programme_id: 'p2',
            period_id: 't1',
            version: 5,
          },
        ],
      });
      await expect(
        assertCurrentBasis(r as never, SCOPE, BASE),
      ).resolves.toMatchObject({ capacity_version: 1 });
    });

    it('treats a capacity version from another tenant or school as unknown (stale)', async () => {
      for (const scope of [
        { tenantId: OTHER_TENANT, organizationId: SCHOOL },
        { tenantId: TENANT, organizationId: SIBLING_SCHOOL },
      ]) {
        expect(
          await codeOf(assertCurrentBasis(reader({}) as never, scope, BASE)),
        ).toBe(ErrorCode.ADMISSIONS_DECISION_STALE_CAPACITY);
      }
    });

    it('refuses a superseded or unknown policy version as STALE_POLICY', async () => {
      const r = reader({
        policy: [
          {
            id: POLICY_V1,
            tenant_id: TENANT,
            organization_id: SCHOOL,
            policy_kind: 'ADMISSION_CRITERIA',
            version: 1,
          },
          {
            id: POLICY_V2,
            tenant_id: TENANT,
            organization_id: SCHOOL,
            policy_kind: 'ADMISSION_CRITERIA',
            version: 2,
          },
        ],
      });
      expect(await codeOf(assertCurrentBasis(r as never, SCOPE, BASE))).toBe(
        ErrorCode.ADMISSIONS_DECISION_STALE_POLICY,
      );
      expect(
        await codeOf(
          assertCurrentBasis(reader({ policy: [] }) as never, SCOPE, BASE),
        ),
      ).toBe(ErrorCode.ADMISSIONS_DECISION_STALE_POLICY);
    });
  });

  describe('decidable application', () => {
    function appReader(application: Row | null, ready = true) {
      return {
        admission_applications: {
          findFirst: jest.fn(async () => application),
        },
        admission_reviews: {
          findFirst: jest.fn(async () => (ready ? { id: 'r1' } : null)),
        },
      };
    }
    const scope = { ...SCOPE, applicationId: APPLICATION };

    it('answers stale evidence, duplicate, state conflict and review-required distinctly', async () => {
      const cases: Array<[Row | null, boolean, string]> = [
        [null, true, ErrorCode.RESOURCE_NOT_FOUND],
        [
          { state: 'DECIDED', version: 3 },
          true,
          ErrorCode.ADMISSIONS_DECISION_DUPLICATE,
        ],
        [
          { state: 'SUBMITTED', version: 3 },
          true,
          ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
        ],
        [
          { state: 'UNDER_REVIEW', version: 4 },
          true,
          ErrorCode.ADMISSIONS_DECISION_STALE_EVIDENCE,
        ],
        [
          { state: 'UNDER_REVIEW', version: 3 },
          false,
          ErrorCode.ADMISSIONS_DECISION_REVIEW_REQUIRED,
        ],
      ];
      for (const [application, ready, code] of cases) {
        expect(
          await codeOf(
            loadDecidableApplication(
              appReader(application, ready) as never,
              scope,
              BASE,
            ),
          ),
        ).toBe(code);
      }
      await expect(
        loadDecidableApplication(
          appReader({ state: 'UNDER_REVIEW', version: 3 }) as never,
          scope,
          BASE,
        ),
      ).resolves.toEqual({ version: 3 });
    });

    it('predicates the application read on tenant and school', async () => {
      const r = appReader({ state: 'UNDER_REVIEW', version: 3 });
      await loadDecidableApplication(r as never, scope, BASE);
      expect(r.admission_applications.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: TENANT,
            organization_id: SCHOOL,
            id: APPLICATION,
          },
        }),
      );
    });
  });

  describe('a score is evidence only', () => {
    const score = { value: 61, scale_max: 100, source_ref: 'aptitude-2026' };

    it('classifies score-resting reasons', () => {
      expect(reasonRestsOnScore('Score 61/100', null)).toBe(true);
      expect(reasonRestsOnScore('Ranked 40th', null)).toBe(true);
      expect(reasonRestsOnScore('Per aptitude-2026 result', score)).toBe(true);
      expect(
        reasonRestsOnScore('Does not meet published criterion 3.2', score),
      ).toBe(false);
    });

    it('refuses a decision whose only basis is the score (422)', () => {
      expect(
        syncCode(() =>
          assertHumanReasonBasis(
            ['Score 61/100', 'Below the score cut-off'],
            score,
          ),
        ),
      ).toBe(ErrorCode.ADMISSIONS_DECISION_SCORE_ONLY_BASIS);
      expect(syncCode(() => assertHumanReasonBasis(['   '], null))).toBe(
        ErrorCode.ADMISSIONS_DECISION_SCORE_ONLY_BASIS,
      );
      expect(
        syncCode(() =>
          assertHumanReasonBasis(
            ['Does not meet published criterion 3.2', 'Score 61/100'],
            score,
          ),
        ),
      ).toBeNull();
    });

    it('stores the score labelled EVIDENCE_ONLY, or nothing', () => {
      expect(scoreEvidenceRecord(score)).toEqual({
        label: 'EVIDENCE_ONLY',
        ...score,
      });
      expect(scoreEvidenceRecord(null)).toBeNull();
      expect(scoreEvidenceRecord(undefined)).toBeNull();
    });

    it('bounds score_evidence and refuses unknown score fields at the pipe', async () => {
      await expect(
        validate(body({ score_evidence: score })),
      ).resolves.toBeInstanceOf(RecordDecisionDto);
      for (const bad of [
        { ...score, value: -1 },
        { ...score, scale_max: 0 },
        { ...score, source_ref: '' },
        { ...score, auto_decide: true },
      ]) {
        await expect(
          validate(body({ score_evidence: bad })),
        ).rejects.toBeInstanceOf(BadRequestException);
      }
    });
  });

  describe('decision body contract', () => {
    it('requires the conflict declaration and the capacity and policy version ids', async () => {
      await expect(validate(body())).resolves.toBeInstanceOf(RecordDecisionDto);
      for (const over of [
        { conflict_declaration: undefined },
        { conflict_declaration: 'no' },
        { base_versions: { application_version: 3 } },
        { base_versions: { ...BASE, capacity_version_id: 'v1' } },
        { base_versions: { ...BASE, policy_version_id: undefined } },
      ]) {
        await expect(validate(body(over))).rejects.toBeInstanceOf(
          BadRequestException,
        );
      }
    });
  });

  describe('duplicate/shared-contact candidates', () => {
    it('reports not evaluated when no reviewed candidate source is bound', async () => {
      await expect(
        evaluateCandidates(undefined, TENANT, SCHOOL, APPLICATION),
      ).resolves.toEqual({
        evaluated: false,
        status: 'NO_CANDIDATE_SOURCE',
        candidate_application_ids: [],
      });
    });

    it('flags application ids only, excluding the application itself, bounded to 20', async () => {
      const many = Array.from({ length: 30 }, (_, i) => `app-${i}`);
      const source = {
        candidatesFor: jest.fn(async () => [APPLICATION, ...many]),
      };
      const warning = await evaluateCandidates(
        source,
        TENANT,
        SCHOOL,
        APPLICATION,
      );
      expect(source.candidatesFor).toHaveBeenCalledWith(
        TENANT,
        SCHOOL,
        APPLICATION,
      );
      expect(warning.status).toBe('CANDIDATES_PRESENT');
      expect(warning.candidate_application_ids).toHaveLength(20);
      expect(warning.candidate_application_ids).not.toContain(APPLICATION);

      const none = await evaluateCandidates(
        { candidatesFor: async () => [] },
        TENANT,
        SCHOOL,
        APPLICATION,
      );
      expect(none).toEqual({
        evaluated: true,
        status: 'NO_CANDIDATES',
        candidate_application_ids: [],
      });
    });
  });
});
