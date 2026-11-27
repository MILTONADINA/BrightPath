import { generateKeyPairSync, sign } from 'crypto';
import { Prisma } from '@prisma/client';
import {
  bandForInput,
  roundForBanding,
  type GradingScaleSpec,
} from './grading-scale-intervals.helper';
import { applyGpaRule, type GpaRuleSourceRow } from './gpa-rule-apply.helper';
import {
  freezeSourceRows,
  gpaContentAddress,
  type GpaSourceRow,
} from './gpa-projection.helper';
import { loadVersionedLetterScale } from './gpa-scale-points.helper';
import {
  digestOf,
  verifyEd25519Signature,
} from './transcript-signature.helper';
import { deriveKeyState } from './transcript-issuer-key-state.helper';
import {
  catalogueCases,
  type CataloguedEvidenceCase,
} from './transcript-activation-case-catalogue.helper';

/**
 * FR-026 / US-90.14 (BP-BLUEPRINT-0594-001): the pre-activation evidence set. Each case
 * runs the real pure helper it names and passes only when that helper gives the stated
 * answer. A family that needs concurrent database state (snapshot races, appeal races)
 * cannot be proven in-process and is reported not_evidenced, which keeps activation
 * blocked. Keys are generated at run time; none is stored.
 */

export type EvidenceStatus = 'passed' | 'failed' | 'not_evidenced';

export interface EvidenceCase {
  code: string;
  status: EvidenceStatus;
  detail: string;
}

const SCALE: GradingScaleSpec = {
  input_unit: 'percent',
  resolution_places: 2,
  domain_min: '0',
  domain_max: '100',
  rounding: null,
  bands: [
    {
      label: 'F',
      lower: '0',
      upper: '50',
      lower_inclusive: true,
      upper_inclusive: false,
      points: '0',
    },
    {
      label: 'D',
      lower: '50',
      upper: '60',
      lower_inclusive: true,
      upper_inclusive: false,
      points: '1',
    },
    {
      label: 'C',
      lower: '60',
      upper: '70',
      lower_inclusive: true,
      upper_inclusive: false,
      points: '2',
    },
    {
      label: 'B',
      lower: '70',
      upper: '80',
      lower_inclusive: true,
      upper_inclusive: false,
      points: '3',
    },
    {
      label: 'A',
      lower: '80',
      upper: '100',
      lower_inclusive: true,
      upper_inclusive: true,
      points: '4',
    },
  ],
};

const BOUNDARY_CASES: Array<[string, string]> = [
  ['49', 'F'],
  ['49.99', 'F'],
  ['50', 'D'],
  ['50.00', 'D'],
  ['50.01', 'D'],
  ['59.99', 'D'],
  ['60', 'C'],
  ['60.01', 'C'],
  ['79.99', 'B'],
  ['80', 'A'],
  ['100', 'A'],
];

function boundaryCase(): EvidenceCase {
  const bad = BOUNDARY_CASES.filter(
    ([value, label]) =>
      bandForInput(SCALE, { value, unit: 'percent' }).label !== label,
  );
  return bad.length === 0
    ? {
        code: 'FR026.boundary.integer_and_decimal',
        status: 'passed',
        detail: `${BOUNDARY_CASES.length} endpoint inputs map as stated`,
      }
    : {
        code: 'FR026.boundary.integer_and_decimal',
        status: 'failed',
        detail: `mismapped: ${bad.map(([v]) => v).join(', ')}`,
      };
}

function roundingCase(): EvidenceCase {
  const declared: GradingScaleSpec = {
    ...SCALE,
    rounding: { stage: 'before_banding', places: 0, mode: 'half_up' },
  };
  const rounded = roundForBanding(
    declared,
    new Prisma.Decimal('59.5'),
  ).toFixed();
  const undeclaredLabel = bandForInput(SCALE, {
    value: '59.5',
    unit: 'percent',
  }).label;
  const declaredLabel = bandForInput(declared, {
    value: '59.5',
    unit: 'percent',
  }).label;
  const ok =
    rounded === '60' && declaredLabel === 'C' && undeclaredLabel === 'D';
  return {
    code: 'FR026.rounding.declared_stage_only',
    status: ok ? 'passed' : 'failed',
    detail: `59.5 declared->${rounded} (${declaredLabel}); undeclared stays ${undeclaredLabel}`,
  };
}

function creditsCase(): EvidenceCase {
  const row = (
    id: string,
    grade: string,
    credits: number | null,
    hours: number | null,
  ): GpaRuleSourceRow => ({
    id,
    grade,
    credits_earned: credits,
    semester_id: 's1',
    course_id: id,
    status: 'enrolled',
    courses: hours == null ? null : { credit_hours: hours },
  });
  const rows = [
    row('a', 'A', 3, 3),
    row('b', 'F', 0, 3),
    row('c', 'B', null, null),
  ];
  const { summary } = applyGpaRule(
    rows,
    {
      attempted_vs_earned: 'earned_credits',
      withdrawn: 'exclude',
      repeats: 'all_attempts',
    },
    [
      { letter: 'A', points: 4 },
      { letter: 'B', points: 3 },
      { letter: 'F', points: 0 },
    ],
  );
  const ok = summary.totalCredits === 3 && summary.cumulativeGpa === 4;
  return {
    code: 'FR026.credits.zero_or_missing',
    status: ok ? 'passed' : 'failed',
    detail: `zero and missing credits excluded: credits ${summary.totalCredits}, GPA ${summary.cumulativeGpa}`,
  };
}

async function missingScaleCase(): Promise<EvidenceCase> {
  const none = await loadVersionedLetterScale(
    {
      grading_scale_versions: { findFirst: () => Promise.resolve(null) },
    } as never,
    'tenant-probe',
  );
  return {
    code: 'FR026.scale.missing_or_withdrawn',
    status: none === null ? 'passed' : 'failed',
    detail:
      none === null
        ? 'no scale in force yields no points, never a guessed scale'
        : 'a scale was inferred',
  };
}

function snapshotReplayCase(): EvidenceCase {
  const scale = [
    { letter: 'A', points: 4 },
    { letter: 'B', points: 3 },
  ];
  const rows: GpaSourceRow[] = [
    {
      id: 'r-2',
      grade: 'B',
      credits_earned: 3,
      semester_id: 's',
      courses: { credit_hours: 3 },
    },
    {
      id: 'r-1',
      grade: 'A',
      credits_earned: 3,
      semester_id: 's',
      courses: { credit_hours: 3 },
    },
  ];
  const address = (input: GpaSourceRow[]) => {
    const { frozen } = freezeSourceRows(input, scale);
    return gpaContentAddress({
      ruleVersionNo: 1,
      rule: { r: 1 },
      scale,
      source: frozen,
    });
  };
  const same = address(rows) === address([...rows].reverse());
  return {
    code: 'FR026.snapshot.replay_content_address',
    status: same ? 'passed' : 'failed',
    detail: same
      ? 'the same frozen set gives the same address in any row order'
      : 'addresses differ on replay',
  };
}

function signingCases(): EvidenceCase[] {
  const v1 = generateKeyPairSync('ed25519');
  const v2 = generateKeyPairSync('ed25519');
  const pem1 = v1.publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const pem2 = v2.publicKey.export({ type: 'spki', format: 'pem' }).toString();
  const bytes = Buffer.from('{"document":"transcript","v":1}');
  const signature = sign(null, bytes, v1.privateKey);
  const historical = verifyEd25519Signature(bytes, signature, pem1);
  const substituted = verifyEd25519Signature(bytes, signature, pem2);
  const tampered = verifyEd25519Signature(
    Buffer.from('{"document":"altered"}'),
    signature,
    pem1,
  );
  const digest = digestOf(bytes).startsWith('sha256:');
  const keyState = deriveKeyState(
    [{ key_version: 1, event_kind: 'superseded', superseded_by_version: 2 }],
    1,
  );
  return [
    {
      code: 'FR026.signing.historical_key_verifies',
      status: historical ? 'passed' : 'failed',
      detail: historical
        ? 'old bytes verify with their own key version'
        : 'historical verification refused',
    },
    {
      code: 'FR026.signing.substitution_and_tamper_refused',
      status: !substituted && !tampered && digest ? 'passed' : 'failed',
      detail: `substituted key ${substituted}, altered bytes ${tampered}`,
    },
    {
      code: 'FR026.signing.revocation_and_supersession_state',
      status: keyState === 'superseded' ? 'passed' : 'failed',
      detail: `key version 1 after a later version: ${keyState}`,
    },
  ];
}

const NOT_EVIDENCED: EvidenceCase[] = [
  {
    code: 'FR026.snapshot.repeat_correction_race',
    status: 'not_evidenced',
    detail:
      'conflict handling is exercised in jest over an in-memory table; no database-backed concurrent run is recorded',
  },
  {
    code: 'FR026.appeal.identity_conflict_and_publication_race',
    status: 'not_evidenced',
    detail:
      'conflict handling is exercised in jest over an in-memory table; no database-backed concurrent run is recorded',
  },
];

export interface CaseRun {
  code: string;
  run: () => EvidenceCase | Promise<EvidenceCase>;
}

/**
 * US-90.14: every case runs on its own. A case that throws is that case's `failed`
 * result; it never aborts or masks another case, so each outcome stands independently.
 */
export async function runIndependently(
  runs: CaseRun[],
): Promise<EvidenceCase[]> {
  const out: EvidenceCase[] = [];
  for (const { code, run } of runs) {
    try {
      out.push(await run());
    } catch (error) {
      out.push({
        code,
        status: 'failed',
        detail: `case threw: ${error instanceof Error ? error.name : 'unknown error'}`,
      });
    }
  }
  return out;
}

/**
 * Runs every FR-026 case in-process. Activation is ready only when every case passed.
 * FR-027: each case carries its catalogue definition (expected result or denial, signal,
 * containment, recovery); a case without one is failed, so it keeps activation blocked.
 */
export async function runActivationEvidence(): Promise<{
  status: 'ready' | 'blocked';
  cases: CataloguedEvidenceCase[];
}> {
  let signing: EvidenceCase[] | null = null;
  const signingAt = (index: number) => () => {
    signing ??= signingCases();
    return signing[index];
  };
  const runs: CaseRun[] = [
    { code: 'FR026.boundary.integer_and_decimal', run: boundaryCase },
    { code: 'FR026.rounding.declared_stage_only', run: roundingCase },
    { code: 'FR026.credits.zero_or_missing', run: creditsCase },
    { code: 'FR026.scale.missing_or_withdrawn', run: missingScaleCase },
    { code: 'FR026.snapshot.replay_content_address', run: snapshotReplayCase },
    {
      code: 'FR026.signing.historical_key_verifies',
      run: signingAt(0),
    },
    {
      code: 'FR026.signing.substitution_and_tamper_refused',
      run: signingAt(1),
    },
    {
      code: 'FR026.signing.revocation_and_supersession_state',
      run: signingAt(2),
    },
  ];
  const cases = catalogueCases([
    ...(await runIndependently(runs)),
    ...NOT_EVIDENCED,
  ]);
  const ready = cases.every((c) => c.status === 'passed');
  return { status: ready ? 'ready' : 'blocked', cases };
}
