import * as fs from 'fs';
import * as path from 'path';

/**
 * Separation-of-duty census (PREFLIGHT G1.6). Every release-catalogue entry
 * with a `dutySeparation` rule is classified here: either it names two distinct
 * actors and is listed with its proving test paths (or a FINDING where the code
 * does not enforce the stated rule), or it names no two actors and is excluded
 * with a reason. A new entry with a dutySeparation rule fails this spec until it
 * is classified, so it cannot ship without a separation scenario.
 */
const BACKEND_ROOT = path.resolve(__dirname, '..', '..');
const CATALOGUE = path.join(
  BACKEND_ROOT,
  'src',
  'release-catalogue',
  'release-catalogue.entries.ts',
);

interface TwoActorRow {
  readonly id: string;
  readonly proofs: readonly string[];
  readonly finding?: string;
}

const FR_011 = 'src/finance-adjustments/rows/FR-011.spec.ts';
const CORRECTION_SCENARIO =
  'src/finance-adjustments/finance-corrections.separation-of-duty.spec.ts';
const WAIVER_SCENARIO =
  'src/finance-collection/finance-waiver.separation-of-duty.spec.ts';
const WAIVER_PROOF = 'src/finance-collection/finance-waiver.fr-020.spec.ts';
const REVERSAL_SCENARIO =
  'src/finance-collection/ledger/ledger-reversal.separation-of-duty.spec.ts';
const REVERSAL_PROOF =
  'src/finance-collection/ledger/ledger-reversal.fr-028.spec.ts';
const REQUESTER_NOT_RECORDED_PROOF =
  'src/finance-collection/ledger/ledger-requester.separation-of-duty.spec.ts';
const FEE_PUBLISH = 'src/finance/fee-policy-publish.service.spec.ts';
const CREDIT_PROOF =
  'src/finance-collection/ledger/ledger-credit.fr-018.spec.ts';
const DISPUTE_PROOF = 'src/finance-collection/finance-dispute.fr-024.spec.ts';
const REFUND_PROOF =
  'src/finance-adjustments/fr-029-ledger-refund.service.spec.ts';
const APPEAL_PROOF = 'src/finance-adjustments/rows/FR-014.spec.ts';
const AID_APPLICANT_PROOF =
  'src/finance-adjustments/aid-awards.service.cov.spec.ts';
const AID_REVIEWER_PROOF = 'src/finance-adjustments/rows/FR-017.spec.ts';
const POLICY_PROOF =
  'src/finance-adjustments/finance-policies.service.cov.spec.ts';
const PLAN_PROOF =
  'src/finance-adjustments/finance-plan-agreements.service.spec.ts';
const F18_6_PROOF = 'src/finance-adjustments/f18-row-proofs-us18.6.spec.ts';

/** Entries whose dutySeparation names two distinct actors. */
const TWO_ACTOR_ENTRIES: readonly TwoActorRow[] = [
  {
    id: 'finance.settlement.record_manual',
    proofs: [],
    finding:
      'FINDING src/finance-adjustments/finance-corrections-decide.helper.ts:46 compares only correction.prepared_by; the settlement recorder (src/finance-adjustments/finance-settlements.service.ts:94 recorded_by) is never compared',
  },
  { id: 'finance.correction.prepare', proofs: [CORRECTION_SCENARIO, FR_011] },
  { id: 'finance.correction.approve', proofs: [CORRECTION_SCENARIO, FR_011] },
  { id: 'finance.approval_policy.prepare', proofs: [POLICY_PROOF] },
  { id: 'finance.approval_policy.approve', proofs: [POLICY_PROOF] },
  {
    id: 'finance.collection_policy.prepare',
    proofs: [],
    finding:
      'FINDING no catalogued operation approves a collection policy; the rule names an approver that does not exist (src/finance-adjustments/finance-policies.controller.ts:73 is the only collection-policy route)',
  },
  { id: 'finance.plan_agreement.propose', proofs: [PLAN_PROOF] },
  { id: 'finance.plan_agreement.accept', proofs: [PLAN_PROOF] },
  { id: 'finance.plan_agreement.renegotiate', proofs: [F18_6_PROOF] },
  { id: 'finance.plan_referral.create', proofs: [F18_6_PROOF] },
  {
    id: 'aid.policy.publish',
    proofs: [],
    finding:
      'FINDING src/finance-adjustments/aid-awards.service.ts:58 assertPolicyCurrent never compares the decision maker with the policy publisher (src/finance-adjustments/aid-intake.service.ts:27)',
  },
  {
    id: 'aid.application.submit',
    proofs: [AID_APPLICANT_PROOF, AID_REVIEWER_PROOF],
  },
  {
    id: 'aid.decision.record',
    proofs: [AID_APPLICANT_PROOF, AID_REVIEWER_PROOF],
  },
  { id: 'aid.appeal.submit', proofs: [APPEAL_PROOF] },
  { id: 'aid.appeal.decide', proofs: [APPEAL_PROOF] },
  {
    id: 'finance.fee_item.create',
    proofs: [],
    finding:
      'FINDING src/finance/fee-policy-publish.service.ts:121 and src/finance/fee-policy-publish.helper.ts:19 compare only the draft created_by/updated_by; the fee item creator (src/finance-collection/fee-policy/finance-fee-item-write.helper.ts:154) is never compared',
  },
  { id: 'finance.fee_policy_draft.create', proofs: [FEE_PUBLISH] },
  { id: 'finance.fee_policy_draft.revise', proofs: [FEE_PUBLISH] },
  { id: 'finance.fee_policy.publish', proofs: [FEE_PUBLISH] },
  { id: 'finance.credit.request', proofs: [CREDIT_PROOF] },
  {
    id: 'finance.credit.decide',
    proofs: [CREDIT_PROOF, REQUESTER_NOT_RECORDED_PROOF],
  },
  { id: 'finance.waiver.request', proofs: [WAIVER_SCENARIO, WAIVER_PROOF] },
  { id: 'finance.waiver.decide', proofs: [WAIVER_SCENARIO, WAIVER_PROOF] },
  {
    id: 'finance.reversal.record',
    proofs: [REVERSAL_SCENARIO, REVERSAL_PROOF],
  },
  {
    id: 'finance.reversal.decide',
    proofs: [REVERSAL_SCENARIO, REVERSAL_PROOF, REQUESTER_NOT_RECORDED_PROOF],
  },
  { id: 'finance.dispute.open', proofs: [DISPUTE_PROOF] },
  { id: 'finance.dispute.resolve', proofs: [DISPUTE_PROOF] },
  { id: 'finance.refund.request', proofs: [REFUND_PROOF] },
];

/** Entries whose dutySeparation does not name two distinct actors. */
const EXCLUDED_ENTRIES: readonly string[] = [
  'finance.settlement.get',
  'finance.correction.list',
  'finance.correction.get',
  'finance.report.view',
  'finance.export.generate',
  'finance.export.retrieve',
  'finance.export.revoke',
  'finance.plan_agreement.missed',
  'finance.plan_referral.revoke',
  'finance.plan_referral.read',
  'aid.credit.apply',
  'aid.award.sponsor_link',
  'aid.award.sponsor_link_revoke',
  'aid.credit.sponsor_read',
  'finance.fee_item.supersede',
  'finance.obligation.batch.create',
  'finance.obligation.batch.resume',
  'finance.settlement.allocate',
  'finance.provider.initiate',
  'finance.provider.reconcile',
  'finance.due_policy.record',
  'finance.provider.callback',
  'publication.grade.published.read',
  'publication.grade.history.read',
  'publication.grade.draft.cohort.read',
];

/** Entry id -> dutySeparation text, read from the catalogue source. */
function parseDutySeparation(source: string): Map<string, string> {
  const rules = new Map<string, string>();
  const lines = source.split('\n');
  let currentId: string | null = null;
  for (let i = 0; i < lines.length; i++) {
    const idLine = /^\s*id: '([^']+)',$/.exec(lines[i]);
    if (idLine) {
      currentId = idLine[1];
      continue;
    }
    const ruleLine = /^\s*dutySeparation:(.*)$/.exec(lines[i]);
    if (ruleLine && currentId) {
      let text = ruleLine[1];
      while (!/,\s*$/.test(text) && i + 1 < lines.length) {
        i++;
        text += ' ' + lines[i];
      }
      const pieces = [...text.matchAll(/'([^']*)'|"([^"]*)"/g)].map(
        (m) => m[1] ?? m[2] ?? '',
      );
      rules.set(currentId, pieces.join(''));
    }
  }
  return rules;
}

describe('PREFLIGHT G1.6 separation-of-duty census', () => {
  const source = fs.readFileSync(CATALOGUE, 'utf8');
  const parsed = parseDutySeparation(source);
  const listed = [
    ...TWO_ACTOR_ENTRIES.map((row) => row.id),
    ...EXCLUDED_ENTRIES,
  ];

  it('classifies every catalogue entry with a dutySeparation rule exactly once', () => {
    expect(new Set(listed).size).toBe(listed.length);
    expect([...parsed.keys()].sort()).toEqual([...listed].sort());
  });

  it('gives every two-actor entry a proving scenario or a FINDING with file:line', () => {
    const provenWithoutProof = TWO_ACTOR_ENTRIES.filter(
      (row) => row.finding === undefined && row.proofs.length === 0,
    ).map((row) => row.id);
    const findingWithoutLine = TWO_ACTOR_ENTRIES.filter(
      (row) => row.finding !== undefined && !/\.ts:\d+/.test(row.finding),
    ).map((row) => row.id);
    const findingWithProof = TWO_ACTOR_ENTRIES.filter(
      (row) => row.finding !== undefined && row.proofs.length > 0,
    ).map((row) => row.id);
    expect(provenWithoutProof).toEqual([]);
    expect(findingWithoutLine).toEqual([]);
    expect(findingWithProof).toEqual([]);
  });

  it('points every proving test path at a spec file that exists', () => {
    const paths = [...new Set(TWO_ACTOR_ENTRIES.flatMap((row) => row.proofs))];
    const missing = paths.filter(
      (proof) => !fs.existsSync(path.join(BACKEND_ROOT, proof)),
    );
    expect(missing).toEqual([]);
  });
});
