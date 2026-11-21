/**
 * The governed inputs CANONICAL-CONTROLS (feature 97) is judged against, and the
 * extractors that read them out of the repository files: the register row, the
 * FIRST_SCHOOL_PORTAL_V1 profile, PRODUCT_SPEC section 1.1 and this feature's
 * applicability table.
 *
 * The canonical backend battery mounts only backend/ (INV-VERIFY-010), so the
 * extracted snapshot is carried here and the *live* re-extraction is asserted by
 * graph-canonical-controls-acceptance.repo-contract.test.ts at gate [84], where
 * the repository files are present and an absent one throws (INV-VERIFY-096).
 */

export const HYPOTHESIS = 'BP-PILOT-OUTCOME-001';
export const GOVERNED = {
  register: 'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv',
  profile: 'docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md',
  productSpec: 'docs/product/PRODUCT_SPEC.md',
  featureSpec: 'features/feature-97-canonical-controls.md',
} as const;

export interface GovernedSnapshot {
  registerHeader: string;
  registerRow: string;
  profileMentions: string[];
  productSpecFieldLabels: string[];
  featureSpecApplicability: string;
}

export const snapshot: GovernedSnapshot = {
  registerHeader:
    'schema_version,profile_id,record_kind,requirement_id,acceptance_ids,parent_id,source_class,source_refs,disposition,BP_GLOBAL_AC_001,BP_GLOBAL_AC_002,BP_GLOBAL_AC_003,BP_GLOBAL_AC_004,BP_GLOBAL_AC_005,BP_GLOBAL_AC_006,BP_GLOBAL_AC_007,BP_GLOBAL_AC_008,BP_GLOBAL_AC_009,BP_GLOBAL_AC_010,BP_GLOBAL_AC_011,BP_GLOBAL_AC_012,BP_GLOBAL_AC_013',
  registerRow:
    '1,PILOT_TEMPLATE_UNAPPROVED,CONTROL_PREREQUISITE,BP-PILOT-OUTCOME-001,BP-PILOT-OUTCOME-AC-001,NONE,INDEPENDENT_PRODUCT_HYPOTHESIS_PENDING_EVIDENCE,PRODUCT_SPEC.md§1.1,ROADMAP_CANDIDATE,PENDING,PENDING,PENDING,PENDING,PENDING,PENDING,APPLIES,PENDING,PENDING,APPLIES,APPLIES,APPLIES,APPLIES',
  profileMentions: [
    'The pilot outcome hypothesis `BP-PILOT-OUTCOME-001` (`ROADMAP_CANDIDATE`) is not referenced, because this release claims no outcome.',
  ],
  productSpecFieldLabels: [
    'Eligible unit and denominator',
    'Cohort and baseline',
    'Primary outcome',
    'Reconciliation outcome',
    'Human burden',
    'Record-quality guardrail',
    'Rights/safety guardrail',
    'Reliability guardrail',
    'Decision rule',
  ],
  featureSpecApplicability:
    '| `BP-PILOT-OUTCOME-001` | CONTROL_PREREQUISITE / PILOT_TEMPLATE_UNAPPROVED | 007, 010..013 | 001..006, 008..009 |',
};

// ------------------------------------------------------------- extraction

export function extractRegister(
  csv: string,
): Pick<GovernedSnapshot, 'registerHeader' | 'registerRow'> {
  const lines = csv.split(/\r?\n/);
  const rows = lines.filter((line) => line.split(',')[3] === HYPOTHESIS);
  if (rows.length !== 1)
    throw new Error(`expected one ${HYPOTHESIS} row, found ${rows.length}`);
  return { registerHeader: lines[0], registerRow: rows[0] };
}

/** Every sentence of the profile that names the hypothesis, whitespace-normalised. */
export function extractProfileMentions(markdown: string): string[] {
  const text = markdown.replace(/\s+/g, ' ');
  return text
    .split(/(?<=\.)\s/)
    .filter((sentence) => sentence.includes(HYPOTHESIS))
    .map((sentence) => sentence.trim());
}

/** First-column labels of the PRODUCT_SPEC section 1.1 measurement table. */
export function extractProductSpecFieldLabels(markdown: string): string[] {
  const start = markdown.indexOf('### 1.1 Pilot outcome hypothesis');
  const end = markdown.indexOf('`BP-PILOT-OUTCOME-AC-001`', start);
  if (start < 0 || end < 0)
    throw new Error('PRODUCT_SPEC section 1.1 not found');
  return markdown
    .slice(start, end)
    .split('\n')
    .filter((line) => line.startsWith('| ') && !line.startsWith('| ---'))
    .map((line) => line.split('|')[1].trim())
    .filter((label) => label !== 'Measurement field');
}

export function extractFeatureSpecApplicability(markdown: string): string {
  const line = markdown
    .split('\n')
    .find((candidate) => candidate.startsWith(`| \`${HYPOTHESIS}\` |`));
  if (!line) throw new Error('feature 97 applicability row not found');
  return line.trim();
}
