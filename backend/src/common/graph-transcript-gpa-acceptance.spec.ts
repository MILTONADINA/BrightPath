// Clause: INV-VERIFY-003 - each anchor is proven twice: the real code satisfies
// the scenario, and a deliberately broken (mutated) policy is DETECTED by the
// same scenario, so no assertion can pass vacuously.
//
// BPB-TRANSCRIPT-GPA D5 acceptance (features/feature-90-transcript-gpa.md,
// acceptance anchor table). Where a real grades service or a tenant-scoped
// helper owns the boundary, the scenario drives it against an in-memory Prisma
// double and checks it agrees with the D2 policy verdict.
import { generateKeyPairSync, sign } from 'crypto';
import { Prisma } from '@prisma/client';
import * as policy from './graph-transcript-gpa-policy-helper';
import type { GradingScaleSpec } from '../grades/grading-scale-intervals.helper';
import type { GpaRuleSourceRow } from '../grades/gpa-rule-apply.helper';
import { TranscriptReadinessService } from '../grades/transcript-readiness.service';
import { TranscriptVerifyService } from '../grades/transcript-verify.service';
import { ResultMappingService } from '../grades/result-mapping.service';
import {
  assertDisclosureAuthorized,
  assertSelectionMatches,
} from '../grades/transcript-disclosure-authority.helper';
import { runActivationEvidence } from '../grades/transcript-activation-evidence.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { AuditService } from '../audit/audit.service';
import type { GradingScaleVersionService } from '../grades/grading-scale-version.service';

type Policy = typeof policy;
type Scenario = (p: Policy) => string[] | Promise<string[]>;

/** Real policy must give no violation; the mutant must give at least one. */
async function proveWithMutant(
  scenario: Scenario,
  mutant: Partial<Policy>,
): Promise<void> {
  expect(await scenario(policy)).toEqual([]);
  expect(
    (await scenario({ ...policy, ...mutant } as Policy)).length,
  ).toBeGreaterThan(0);
}

const TENANT = 'tenant-1';

const band = (
  label: string,
  lower: string,
  upper: string,
  points: string,
  upperInclusive = false,
) => ({
  label,
  lower,
  upper,
  lower_inclusive: true,
  upper_inclusive: upperInclusive,
  points,
});

const SCALE: GradingScaleSpec = {
  input_unit: 'percent',
  resolution_places: 2,
  domain_min: '0',
  domain_max: '100',
  rounding: null,
  bands: [
    band('F', '0', '50', '0'),
    band('D', '50', '60', '1'),
    band('C', '60', '70', '2'),
    band('B', '70', '80', '3'),
    band('A', '80', '100', '4', true),
  ],
};
const LETTERS = [
  { letter: 'A', points: 4 },
  { letter: 'B', points: 3 },
  { letter: 'C', points: 2 },
  { letter: 'F', points: 0 },
];
const RULE = {
  version_no: 1,
  treatments: {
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
  },
};
const gpaRow = (
  id: string,
  grade: string,
  credits: number,
  extra: Partial<GpaRuleSourceRow> = {},
): GpaRuleSourceRow => ({
  id,
  grade,
  credits_earned: credits,
  semester_id: 's1',
  course_id: id,
  status: 'enrolled',
  courses: { credit_hours: credits },
  ...extra,
});

/** Any model: findFirst -> null, findMany -> [] (an unconfigured tenant). */
function emptyPrisma(): PrismaService {
  const model = {
    findFirst: jest.fn().mockResolvedValue(null),
    findMany: jest.fn().mockResolvedValue([]),
    count: jest.fn().mockResolvedValue(0),
  };
  return new Proxy({}, { get: () => model }) as unknown as PrismaService;
}

const keyPair = () => {
  const pair = generateKeyPairSync('ed25519');
  return {
    privateKey: pair.privateKey,
    pem: pair.publicKey.export({ type: 'spki', format: 'pem' }).toString(),
  };
};

describe('Graph transcript-gpa acceptance', () => {
  // US-90.1 (BP-BLUEPRINT-0579-001)
  it('BP-BLUEPRINT-0579-AC-001 infers no 4.0 scale fee or official transcript authority for an unconfigured institution', async () => {
    const service = new TranscriptReadinessService(emptyPrisma());
    const scenario: Scenario = async (p) => {
      const violations: string[] = [];
      const verdict = p.decideTranscriptAuthority({});
      for (const op of p.TRANSCRIPT_OPERATIONS) {
        const real = await service.readiness(TENANT, op);
        if (real.status !== 'not_configured') violations.push(`service ${op}`);
        if (verdict.answers[op].status !== real.status) {
          violations.push(`policy disagrees on ${op}`);
        }
      }
      if (verdict.official_transcript_authority) violations.push('official');
      if (verdict.inferred.scale !== null || verdict.inferred.fee !== null) {
        violations.push('inferred default');
      }
      const gpa = p.decideGpa({
        rule: RULE,
        scale: null,
        rows: [gpaRow('a', 'A', 3)],
      });
      if (gpa.ok) violations.push('gpa ran on an inferred scale');
      return violations;
    };
    await proveWithMutant(scenario, {
      decideTranscriptAuthority: (config) => ({
        ...policy.decideTranscriptAuthority(config),
        answers: Object.fromEntries(
          policy.TRANSCRIPT_OPERATIONS.map((op) => [op, { status: 'ready' }]),
        ) as never,
        official_transcript_authority: true,
      }),
    });
    await expect(
      service.assertReady(TENANT, 'official_transcript'),
    ).rejects.toMatchObject({
      response: { code: 'TRANSCRIPT.AUTHORITY.NOT_CONFIGURED' },
    });
  });

  // US-90.2 (BP-BLUEPRINT-0580-001)
  it('BP-BLUEPRINT-0580-AC-001 accepts no gap overlap or implicit pre-rounding change at any grading band endpoint', async () => {
    const scenario: Scenario = (p) => {
      const violations: string[] = [];
      for (const b of SCALE.bands) {
        for (const endpoint of [b.lower, b.upper]) {
          const e = new Prisma.Decimal(endpoint);
          for (const value of [
            e.minus('0.01'),
            e,
            e.plus('0.01'),
            e.minus(1),
            e.plus(1),
          ]) {
            if (value.lt(0) || value.gt(100)) continue;
            const verdict = p.decideBand(SCALE, {
              value: value.toFixed(),
              unit: 'percent',
            });
            if (!verdict.ok) {
              violations.push(`no band for ${value.toFixed()}`);
              continue;
            }
            if (verdict.banded_value !== value.toFixed()) {
              violations.push(`implicit rounding at ${value.toFixed()}`);
            }
            const expected = SCALE.bands.find(
              (x) =>
                value.gte(x.lower) &&
                (x.upper_inclusive ? value.lte(x.upper) : value.lt(x.upper)),
            );
            if (verdict.label !== expected?.label)
              violations.push(`mismap ${value.toFixed()}`);
          }
        }
      }
      const gap = {
        ...SCALE,
        bands: [
          band('F', '0', '50', '0'),
          band('A', '50.01', '100', '4', true),
        ],
      };
      const overlap = {
        ...SCALE,
        bands: [
          band('F', '0', '50', '0', true),
          band('A', '50', '100', '4', true),
        ],
      };
      const implicit = {
        ...SCALE,
        rounding: { stage: 'after_banding', places: 0, mode: 'half_up' },
      } as unknown as GradingScaleSpec;
      for (const [name, spec] of [
        ['gap', gap],
        ['overlap', overlap],
        ['implicit', implicit],
      ] as const) {
        if (p.decideScaleActivation(spec).ok)
          violations.push(`${name} activated`);
      }
      if (!p.decideScaleActivation(SCALE).ok)
        violations.push('valid scale refused');
      return violations;
    };
    await proveWithMutant(scenario, {
      decideScaleActivation: () => ({ ok: true }),
    });
    await proveWithMutant(scenario, {
      decideBand: (spec, input) => {
        const real = policy.decideBand(spec, input);
        return real.ok
          ? {
              ...real,
              banded_value: new Prisma.Decimal(input.value)
                .toDecimalPlaces(0)
                .toFixed(),
            }
          : real;
      },
    });
  });

  // US-90.3 (BP-BLUEPRINT-0581-001)
  it('BP-BLUEPRINT-0581-AC-001 preserves mapping provenance across scale changes and rejects unknown input units', async () => {
    // Real service: append-only mapping rows over an in-memory table.
    const table: Array<Record<string, any>> = [];
    let scale = { id: 'scale-v1', version_no: 1, spec: SCALE };
    const prisma = {
      grades: {
        findFirst: jest.fn().mockResolvedValue({
          marks_obtained: new Prisma.Decimal('72.5'),
          max_marks: 100,
          verified_at: new Date('2026-10-01T00:00:00.000Z'),
        }),
        update: jest.fn(),
      },
      result_mappings: {
        findFirst: jest.fn(async ({ where }: any) => {
          const rows = table.filter(
            (r) =>
              r.tenant_id === where.tenant_id &&
              (where.intent_id
                ? r.intent_id === where.intent_id
                : r.grade_id === where.grade_id),
          );
          return rows.sort((a, b) => b.version_no - a.version_no)[0] ?? null;
        }),
        create: jest.fn(async ({ data }: any) => {
          const created = { id: `map-${table.length + 1}`, ...data };
          table.push(created);
          return created;
        }),
      },
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
    };
    const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    const scales = { currentVersion: jest.fn(async () => scale) };
    const service = new ResultMappingService(
      prisma as unknown as PrismaService,
      audit as unknown as AuditService,
      scales as unknown as GradingScaleVersionService,
    );
    const first = await service.mapResult(TENANT, 'registrar-1', 'grade-1', {
      intent_id: 'i-1',
    } as never);
    const firstCopy = JSON.stringify(first);
    scale = {
      id: 'scale-v2',
      version_no: 2,
      spec: {
        ...SCALE,
        bands: [
          band('F', '0', '60', '0'),
          band('C', '60', '75', '2'),
          band('A', '75', '100', '4', true),
        ],
      },
    };
    const second = await service.mapResult(TENANT, 'registrar-2', 'grade-1', {
      intent_id: 'i-2',
    } as never);
    expect(first).toMatchObject({
      version_no: 1,
      label: 'B',
      scale_version_id: 'scale-v1',
    });
    expect(second).toMatchObject({
      version_no: 2,
      label: 'C',
      supersedes: first.id,
      created_by: 'registrar-2',
    });
    expect(JSON.stringify(table[0])).toBe(firstCopy);
    expect(prisma.grades.update).not.toHaveBeenCalled();
    expect(audit.logAwait).toHaveBeenCalledTimes(2);

    // Policy scenario: the same story through the D2 verdict, with a mutant.
    const scenario: Scenario = (p) => {
      const violations: string[] = [];
      const result = {
        id: 'grade-1',
        state: 'published' as const,
        value: '72.5',
        unit: 'percent',
      };
      const v1 = p.decideResultMapping({
        result,
        scaleInForce: { id: 'scale-v1', version_no: 1, spec: SCALE },
        history: [],
        actorId: 'r1',
      });
      if (!v1.ok) return ['v1 refused'];
      const snapshot = JSON.stringify(v1.record);
      const v2 = p.decideResultMapping({
        result,
        scaleInForce: scale,
        history: v1.history,
        actorId: 'r2',
      });
      if (!v2.ok) return ['v2 refused'];
      if (JSON.stringify(v2.history[0]) !== snapshot)
        violations.push('v1 provenance changed');
      if (v2.record.supersedes !== v1.record.version_no)
        violations.push('no lineage');
      if (v2.record.label !== second.label)
        violations.push('policy disagrees with service');
      const unknown = p.decideResultMapping({
        result: { ...result, unit: 'points' },
        scaleInForce: scale,
        history: v2.history,
        actorId: 'r3',
      });
      if (unknown.ok) violations.push('unknown unit accepted');
      const client = p.decideResultMapping({
        result,
        scaleInForce: scale,
        history: v2.history,
        actorId: 'r3',
        clientSuppliedMapping: { label: 'A' },
      });
      if (client.ok) violations.push('client value accepted');
      return violations;
    };
    await proveWithMutant(scenario, {
      decideResultMapping: (req) => {
        const real = policy.decideResultMapping({
          ...req,
          clientSuppliedMapping: null,
          result: { ...req.result, unit: 'percent' },
        });
        if (!real.ok) return real;
        // Mutant rewrites history in place: the old mapping takes the new scale.
        return {
          ...real,
          history: real.history.map((m) => ({
            ...m,
            scale_version_id: real.record.scale_version_id,
          })),
        };
      },
    });
  });

  // US-90.4 (BP-BLUEPRINT-0582-001)
  it('BP-BLUEPRINT-0582-AC-001 applies only the named versioned GPA inclusion and credit rule and refuses missing policy', async () => {
    const rows = [
      gpaRow('r1', 'F', 3, {
        course_id: 'MATH',
        enrollment_date: '2025-01-01',
      }),
      gpaRow('r2', 'A', 3, {
        course_id: 'MATH',
        enrollment_date: '2025-09-01',
      }),
      gpaRow('w1', 'B', 3, { status: 'withdrawn' }),
    ];
    const scenario: Scenario = (p) => {
      const violations: string[] = [];
      const v1 = p.decideGpa({ rule: RULE, scale: LETTERS, rows });
      if (
        !v1.ok ||
        v1.summary.cumulativeGpa !== 4 ||
        v1.summary.totalCredits !== 3
      )
        violations.push('rule v1 not applied');
      const { repeats: _r, ...incomplete } = RULE.treatments;
      const refused = p.decideGpa({
        rule: { version_no: 2, treatments: incomplete },
        scale: LETTERS,
        rows,
      });
      if (refused.ok || !refused.missing.includes('repeats'))
        violations.push('missing element not named');
      return violations;
    };
    await proveWithMutant(scenario, {
      decideGpa: (input) =>
        policy.decideGpa({
          ...input,
          rule: input.rule && {
            ...input.rule,
            treatments: { ...RULE.treatments, ...input.rule.treatments },
          },
        }),
    });
  });

  // US-90.5 (BP-BLUEPRINT-0583-001)
  it('BP-BLUEPRINT-0583-AC-001 reproduces the same content-addressed projection and supersedes atomically on correction', async () => {
    const rows = [gpaRow('b', 'B', 3), gpaRow('a', 'A', 3)];
    const scenario: Scenario = (p) => {
      const violations: string[] = [];
      const input = { ruleVersionNo: 1, rule: RULE.treatments, scale: LETTERS };
      const one = p.decideGpaProjectionAddress({ ...input, rows });
      const two = p.decideGpaProjectionAddress({
        ...input,
        rows: [...rows].reverse(),
      });
      if (!('content_address' in one) || !('content_address' in two))
        return ['refused'];
      if (one.content_address !== two.content_address)
        violations.push('replay differs');
      const current = {
        id: 'p1',
        version_no: 1,
        content_address: one.content_address,
      };
      const race = p.decideProjectionSupersession({
        current: { id: 'p2', version_no: 2, content_address: 'sha256:x' },
        basedOnId: 'p1',
        candidateAddress: 'sha256:y',
      });
      if (race.ok) violations.push('mixed-source supersession');
      const plan = p.decideProjectionSupersession({
        current,
        basedOnId: 'p1',
        candidateAddress: 'sha256:y',
      });
      if (
        !plan.ok ||
        plan.outcome !== 'supersede' ||
        plan.supersedes !== 'p1' ||
        plan.retained !== current
      ) {
        violations.push('no atomic linked supersession');
      }
      return violations;
    };
    await proveWithMutant(scenario, {
      decideProjectionSupersession: (input) => ({
        ok: true,
        outcome: 'supersede',
        retained: null,
        next_version_no: 1,
        supersedes: null,
        content_address: input.candidateAddress,
      }),
    });
    await proveWithMutant(scenario, {
      decideGpaProjectionAddress: (input) => {
        const real = policy.decideGpaProjectionAddress(input);
        return 'content_address' in real
          ? {
              ...real,
              content_address: `${real.content_address}:${input.rows[0]?.id}`,
            }
          : real;
      },
    });
  });

  // US-90.6 (BP-BLUEPRINT-0584-001)
  it('BP-BLUEPRINT-0584-AC-001 minimizes the transcript to the approved issuer schema fields', async () => {
    const database = {
      learner_name: 'Ama',
      student_number: 'S-1',
      national_id: 'GHA-1',
      health_note: 'x',
    };
    const scenario: Scenario = (p) => {
      const before = JSON.stringify(database);
      const verdict = p.decideTranscriptMinimization({
        source: database,
        approvedSchema: {
          issuer_id: 'i',
          schema_version: 1,
          allowed_fields: ['learner_name', 'student_number'],
        },
        requestedFields: Object.keys(database),
      });
      if (!verdict.ok) return ['refused'];
      const violations: string[] = [];
      const extra = Object.keys(verdict.document).filter(
        (k) => !['learner_name', 'student_number'].includes(k),
      );
      if (extra.length > 0) violations.push(`leaked ${extra.join(',')}`);
      if (JSON.stringify(database) !== before)
        violations.push('database copy mutated');
      if (
        p.decideTranscriptMinimization({
          source: database,
          approvedSchema: null,
          requestedFields: ['learner_name'],
        }).ok
      ) {
        violations.push('no schema still produced a document');
      }
      return violations;
    };
    await proveWithMutant(scenario, {
      decideTranscriptMinimization: (input) => ({
        ok: true,
        document: { ...input.source },
        omitted_fields: [],
      }),
    });
  });

  // US-90.7 (BP-BLUEPRINT-0585-001)
  it('BP-BLUEPRINT-0585-AC-001 rejects a scanned seal on client bytes and substituted issuer or key evidence', async () => {
    const v1 = keyPair();
    const keyRow = {
      issuer_id: 'issuer-1',
      key_version: 1,
      algorithm: 'ed25519',
      public_key_pem: v1.pem,
    };
    const prisma = {
      transcript_issuer_keys: {
        findFirst: jest.fn(async ({ where }: any) =>
          where.tenant_id === TENANT &&
          where.issuer_id === keyRow.issuer_id &&
          where.key_version === keyRow.key_version
            ? keyRow
            : null,
        ),
      },
      transcript_issuer_key_events: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    const verifier = new TranscriptVerifyService(
      prisma as unknown as PrismaService,
    );
    const bytes = Buffer.from('{"transcript":"issued"}');
    const signature = sign(null, bytes, v1.privateKey);
    const dto = (over: Record<string, unknown> = {}) => ({
      document_base64: bytes.toString('base64'),
      signature_base64: signature.toString('base64'),
      issuer_id: 'issuer-1',
      algorithm: 'ed25519',
      key_version: 1,
      ...over,
    });
    await expect(
      verifier.verify(TENANT, dto() as never),
    ).resolves.toMatchObject({ verified: true });
    const sealPng = Buffer.from('scanned seal image').toString('base64');
    await expect(
      verifier.verify(
        TENANT,
        dto({
          document_base64: Buffer.from('client pdf').toString('base64'),
          signature_base64: sealPng,
        }) as never,
      ),
    ).rejects.toMatchObject({
      response: { code: 'TRANSCRIPT.SIGNATURE.INVALID' },
    });
    for (const over of [
      { issuer_id: 'issuer-2' },
      { algorithm: 'rsa' },
      { key_version: 2 },
    ]) {
      await expect(
        verifier.verify(TENANT, dto(over) as never),
      ).rejects.toMatchObject({
        response: { code: 'TRANSCRIPT.SIGNATURE.INVALID' },
      });
    }
    expect(keyRow.public_key_pem).toBe(v1.pem);

    const scenario: Scenario = (p) => {
      const violations: string[] = [];
      const keys = [keyRow];
      const claim = {
        bytes,
        signature,
        issuer_id: 'issuer-1',
        algorithm: 'ed25519',
        key_version: 1,
      };
      if (!p.decideOfficialVerification(claim, keys, []).ok)
        violations.push('valid refused');
      const seal = p.decideOfficialVerification(
        {
          ...claim,
          bytes: Buffer.from('client pdf'),
          signature: null,
          scanned_seal_image: Buffer.from('seal'),
        },
        keys,
        [],
      );
      if (seal.ok) violations.push('scanned seal verified');
      for (const over of [
        { issuer_id: 'issuer-2' },
        { algorithm: 'rsa' },
        { key_version: 2 },
      ]) {
        if (p.decideOfficialVerification({ ...claim, ...over }, keys, []).ok) {
          violations.push(`substitution ${Object.keys(over)[0]} verified`);
        }
      }
      return violations;
    };
    await proveWithMutant(scenario, {
      decideOfficialVerification: (claim) => ({
        ok: true,
        verified: true,
        issuer_id: claim.issuer_id,
        key_version: claim.key_version,
        key_state: 'active',
        digest: 'sha256:seal',
      }),
    });
  });

  // US-90.8 (BP-BLUEPRINT-0586-001)
  it('BP-BLUEPRINT-0586-AC-001 labels completeness and authenticity independently with pending appealed and omitted results', async () => {
    const results = [
      { course_code: 'PHYS', state: 'pending' as const },
      { course_code: 'CHEM', state: 'appealed' as const },
      { course_code: 'ART', state: 'omitted' as const },
    ];
    const issuance = { issuance_id: 'iss-1', key_id: 'k1' };
    const scenario: Scenario = (p) => {
      const violations: string[] = [];
      const combos = [
        { scope: 'interim', authenticity: 'unofficial', issuance: null },
        { scope: 'interim', authenticity: 'official', issuance },
        { scope: 'final', authenticity: 'unofficial', issuance: null },
        { scope: 'final', authenticity: 'official', issuance },
      ] as const;
      for (const c of combos) {
        const verdict = p.decideTranscriptLabels({
          ...c,
          as_of: c.scope === 'interim' ? '2026-11-01T00:00:00.000Z' : null,
          completeness_rule_satisfied: c.scope === 'final',
          results: c.scope === 'final' ? [] : results,
        });
        if (!verdict.ok) {
          violations.push(`${c.scope}/${c.authenticity} refused`);
          continue;
        }
        if (
          verdict.scope !== c.scope ||
          verdict.authenticity !== c.authenticity
        )
          violations.push('axes coupled');
        if (c.authenticity === 'unofficial' && verdict.issuance_reference)
          violations.push('seal on unofficial');
        if (c.scope === 'interim' && verdict.pending_results.join() !== 'PHYS')
          violations.push('pending unlabelled');
      }
      const finalWithoutRule = p.decideTranscriptLabels({
        scope: 'final',
        authenticity: 'official',
        as_of: null,
        completeness_rule_satisfied: false,
        results,
        issuance,
      });
      if (finalWithoutRule.ok) violations.push('seal implied finality');
      const officialWithoutIssuance = p.decideTranscriptLabels({
        scope: 'final',
        authenticity: 'official',
        as_of: null,
        completeness_rule_satisfied: true,
        results: [],
      });
      if (officialWithoutIssuance.ok)
        violations.push('completeness implied authenticity');
      return violations;
    };
    await proveWithMutant(scenario, {
      decideTranscriptLabels: (input) => ({
        ok: true,
        scope: input.scope,
        authenticity: input.completeness_rule_satisfied
          ? 'official'
          : input.authenticity,
        as_of: input.as_of,
        pending_results: [],
        appealed_results: [],
        omitted_results: [],
        issuance_reference: input.issuance ?? null,
      }),
    });
  });

  // US-90.9 (BP-BLUEPRINT-0587-001)
  it('BP-BLUEPRINT-0587-AC-001 reauthorizes purpose and recipient and claims delivery only', async () => {
    const t = (d: number) => new Date(Date.UTC(2026, 10, d));
    const selections = [
      { purpose_code: 'scholarship', recipient_id: 'uni-a', selected_at: t(1) },
    ];
    const grants = [
      {
        purpose_code: 'scholarship',
        recipient_id: 'uni-a',
        status: 'granted' as const,
        recorded_at: t(1),
      },
    ];
    // Real tenant-scoped helpers over an in-memory tx.
    const latest = <T extends Record<string, any>>(
      rows: T[],
      where: Record<string, any>,
      key: string,
    ) =>
      rows
        .filter((r) =>
          Object.entries(where).every(
            ([k, v]) => k === 'tenant_id' || k === 'request_id' || r[k] === v,
          ),
        )
        .sort((a, b) => b[key] - a[key])[0] ?? null;
    const tx = {
      transcript_disclosure_grants: {
        findFirst: jest.fn(async ({ where }: any) =>
          latest(grants, where, 'recorded_at'),
        ),
      },
      transcript_request_selections: {
        findFirst: jest.fn(async ({ where }: any) =>
          latest(selections, where, 'selected_at'),
        ),
      },
    } as unknown as Prisma.TransactionClient;
    const realAllows = async (purpose: string, recipient: string) => {
      try {
        await assertSelectionMatches(tx, TENANT, 'req-1', purpose, recipient);
        await assertDisclosureAuthorized(tx, TENANT, purpose, recipient);
        return true;
      } catch {
        return false;
      }
    };
    const scenario: Scenario = async (p) => {
      const violations: string[] = [];
      for (const recipient of ['uni-a', 'uni-b']) {
        const verdict = p.decideDisclosure({
          purpose_code: 'scholarship',
          recipient_id: recipient,
          selections,
          grants,
        });
        if (verdict.ok !== (await realAllows('scholarship', recipient)))
          violations.push(`disagree on ${recipient}`);
        if (recipient === 'uni-b' && verdict.ok)
          violations.push('substituted recipient not re-authorized');
      }
      const record = p.decideDeliveryClaim({
        request_id: 'req-1',
        purpose_code: 'scholarship',
        recipient_id: 'uni-a',
        delivered_at: t(2).toISOString(),
      });
      if (
        record.claim !== 'delivery_only' ||
        record.outcome.status !== 'not_evidenced'
      )
        violations.push('claims acceptance');
      return violations;
    };
    await proveWithMutant(scenario, {
      decideDisclosure: () => ({ ok: true, authorizes: 'delivery_only' }),
    });
  });

  // US-90.10 (BP-BLUEPRINT-0588-001)
  it('BP-BLUEPRINT-0588-AC-001 keeps old issued bytes verifiable after key rotation and source correction', async () => {
    const v1 = keyPair();
    const v2 = keyPair();
    const keys = [
      {
        issuer_id: 'issuer-1',
        key_version: 1,
        algorithm: 'ed25519',
        public_key_pem: v1.pem,
      },
      {
        issuer_id: 'issuer-1',
        key_version: 2,
        algorithm: 'ed25519',
        public_key_pem: v2.pem,
      },
    ];
    const events = [
      { key_version: 1, event_kind: 'superseded', superseded_by_version: 2 },
    ];
    const oldBytes = Buffer.from('{"gpa":"3.10"}');
    const oldSig = sign(null, oldBytes, v1.privateKey);
    const prisma = {
      transcript_issuer_keys: {
        findFirst: jest.fn(
          async ({ where }: any) =>
            keys.find(
              (k) =>
                k.issuer_id === where.issuer_id &&
                k.key_version === where.key_version,
            ) ?? null,
        ),
      },
      transcript_issuer_key_events: {
        findMany: jest.fn().mockResolvedValue(events),
      },
    };
    const verifier = new TranscriptVerifyService(
      prisma as unknown as PrismaService,
    );
    await expect(
      verifier.verify(TENANT, {
        document_base64: oldBytes.toString('base64'),
        signature_base64: oldSig.toString('base64'),
        issuer_id: 'issuer-1',
        algorithm: 'ed25519',
        key_version: 1,
      } as never),
    ).resolves.toMatchObject({
      verified: true,
      key_version: 1,
      key_state: 'superseded',
    });

    const scenario: Scenario = (p) => {
      const violations: string[] = [];
      const claim = {
        bytes: oldBytes,
        signature: oldSig,
        issuer_id: 'issuer-1',
        algorithm: 'ed25519',
        key_version: 1,
      };
      const verdict = p.decideOfficialVerification(claim, keys, events);
      if (!verdict.ok || verdict.key_version !== 1)
        violations.push('historical key no longer verifies');
      if (
        p.decideOfficialVerification({ ...claim, key_version: 2 }, keys, events)
          .ok
      )
        violations.push('new key claims old bytes');
      const status = p.decideIssuanceSupersession('iss-1', [
        { id: 'iss-1', supersedes: null },
        { id: 'iss-2', supersedes: 'iss-1' },
      ]);
      if (status.status !== 'superseded' || status.superseded_by !== 'iss-2')
        violations.push('no pointer to correction');
      return violations;
    };
    await proveWithMutant(scenario, {
      decideOfficialVerification: (claim, registered, keyEvents) =>
        policy.decideOfficialVerification(
          claim,
          registered.filter(
            (k) => !keyEvents.some((e) => e.key_version === k.key_version),
          ),
          keyEvents,
        ),
    });
  });

  // US-90.11 (BP-BLUEPRINT-0589-001)
  it('BP-BLUEPRINT-0589-AC-001 publishes no recognition without a versioned award and lawful disclosure decision', async () => {
    const scenario: Scenario = (p) => {
      const violations: string[] = [];
      for (const gpa of [3.5, 4.0]) {
        const verdict = p.decideRecognitionPublication({
          gpa,
          award: null,
          disclosurePolicy: null,
        });
        if (verdict.published.length > 0 || verdict.public_name_published)
          violations.push(`published at ${gpa}`);
      }
      return violations;
    };
    await proveWithMutant(scenario, {
      decideRecognitionPublication: ({ gpa }) => ({
        published: gpa !== null && gpa >= 3.5 ? ['deans_list'] : [],
        public_name_published: false,
        reason: 'gpa_threshold',
      }),
    });
  });

  // US-90.12 (BP-BLUEPRINT-0590-001)
  it('BP-BLUEPRINT-0590-AC-001 keeps standing a reasoned appealable decision not imposed by a cached GPA', async () => {
    const scenario: Scenario = (p) => {
      const violations: string[] = [];
      for (const cachedGpa of [0.5, 1.9]) {
        for (const demand of [
          'probation',
          'discontinuation',
          'reduced_load',
        ] as const) {
          const verdict = p.decideStanding({
            cachedGpa,
            automatedDemand: demand,
            decision: null,
          });
          if (verdict.ok && verdict.standing !== 'no_decision')
            violations.push(`${demand} imposed at ${cachedGpa}`);
        }
      }
      const decided = p.decideStanding({
        cachedGpa: 3.9,
        automatedDemand: null,
        decision: {
          standing_code: 'probation',
          decided_by: 'board',
          actor_authorized: true,
          reason: 'r',
          policy_ref: 'p',
          evidence_ref: 'e',
          notice_ref: 'n',
          appeal_deadline: new Date('2026-12-01T00:00:00.000Z'),
        },
      });
      if (
        !decided.ok ||
        decided.standing !== 'probation' ||
        !decided.appealable
      )
        violations.push('decision not honoured');
      return violations;
    };
    await proveWithMutant(scenario, {
      decideStanding: (input) =>
        input.decision
          ? policy.decideStanding(input)
          : {
              ok: true,
              standing:
                input.cachedGpa !== null && input.cachedGpa < 2
                  ? 'probation'
                  : 'good_standing',
              appealable: false,
            },
    });
  });

  // US-90.13 (BP-BLUEPRINT-0591-001)
  it('BP-BLUEPRINT-0591-AC-001 omits recognition fields from the transcript unless award and issuer disclosure both permit', async () => {
    const document = { learner_name: 'Ama', honours: 'First Class' };
    const awards = [
      {
        award_code: 'honours',
        status: 'approved' as const,
        consent: 'granted' as const,
      },
    ];
    const scenario: Scenario = (p) => {
      const violations: string[] = [];
      const withheld = p.decideTranscriptRecognition({
        document,
        awards,
        policy: {
          issuer_id: 'i',
          schema_version: 1,
          disclosed_recognition_fields: [],
        },
      });
      if ('honours' in withheld.document)
        violations.push('held award without disclosure on transcript');
      if (!('honours' in document))
        violations.push('private projection erased');
      const allowed = p.decideTranscriptRecognition({
        document,
        awards,
        policy: {
          issuer_id: 'i',
          schema_version: 1,
          disclosed_recognition_fields: ['honours'],
        },
      });
      if (!('honours' in allowed.document))
        violations.push('permitted field dropped');
      return violations;
    };
    await proveWithMutant(scenario, {
      decideTranscriptRecognition: (input) => ({
        document: { ...input.document },
        decision: {
          published: input.awards.map((a) => a.award_code),
          withheld: [],
        },
      }),
    });
  });

  // US-90.14 (BP-BLUEPRINT-0594-001)
  it('BP-BLUEPRINT-0594-AC-001 passes boundary signing snapshot and appeal recovery cases independently before activation', async () => {
    const evidence = await runActivationEvidence();
    const scenario: Scenario = (p) => {
      const violations: string[] = [];
      const verdict = p.decideActivationReadiness(evidence.cases);
      // The real run cannot evidence the database races: activation stays blocked.
      if (verdict.status !== 'blocked')
        violations.push('activated without race evidence');
      if (verdict.status !== evidence.status)
        violations.push('policy disagrees with the evidence run');
      const inProcess = evidence.cases.filter(
        (c) => c.status !== 'not_evidenced',
      );
      if (inProcess.some((c) => c.status !== 'passed'))
        violations.push('an in-process case failed');
      for (const c of inProcess) {
        if (verdict.blocking.includes(c.code))
          violations.push(`passed case ${c.code} blocks`);
      }
      // Remove one passed family: it, and only it, joins the blocking set.
      const dropped = inProcess[0].code;
      const without = p.decideActivationReadiness(
        evidence.cases.filter((c) => c.code !== dropped),
      );
      if (!without.blocking.includes(dropped))
        violations.push('a missing family did not block');
      const conflicted = p.decideAppealAdmission({
        filing: {
          now: new Date('2026-11-01T00:00:00.000Z'),
          appealDeadline: new Date('2026-12-01T00:00:00.000Z'),
          exceptionReason: null,
          filerId: 'learner-1',
          deciderId: 'board-1',
        },
        decisionStudentId: 'stu-1',
        filerPermittedStudentIds: ['stu-1'],
        reviewerId: 'board-1',
      });
      if (!('ok' in conflicted) || conflicted.ok !== false)
        violations.push('conflicted reviewer admitted');
      return violations;
    };
    await proveWithMutant(scenario, {
      decideActivationReadiness: () => ({ status: 'ready', blocking: [] }),
    });
    await proveWithMutant(scenario, {
      decideAppealAdmission: ({ filing }) => ({
        admitted: true,
        filedAfterDeadline: filing.now > filing.appealDeadline,
      }),
    });
  });
});
