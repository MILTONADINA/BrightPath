/**
 * Shared fixtures for the feature 41 Test Coverage Map anchors
 * (graph-ux-journeys D3/D4). Test-only: excluded from the build by the
 * `*.spec-helper.ts` pattern in tsconfig.build.json.
 */
import {
  GLOBAL_CRITERIA,
  JOURNEY_REQUIRED_STATE_FAMILIES,
  MATRIX_SCENARIO_CLASSES,
  type JourneyPackage,
  type ProfileCriterionMatrix,
  type TokenChange,
} from '../graph-ux-journeys-policy-helper';

/** A journey package with every FR-001/FR-002 element supplied. */
export function ux41CompletePackage(): JourneyPackage {
  const evidence = (id: string) => ({
    id,
    kind: 'designed_wireframe' as const,
  });
  return {
    journeyId: 'attendance.mark',
    authorId: 'designer-1',
    actorContext: {
      actor: 'teacher',
      profileId: 'FIRST_SCHOOL_PORTAL_V1',
      evidenceIds: ['research-1'],
    },
    wireflowRef: 'wireflow-1',
    wireframes: [
      ...JOURNEY_REQUIRED_STATE_FAMILIES.map((family) => ({
        stateId: `${family}-main`,
        family,
        evidence: evidence(`wf-${family}`),
      })),
      { stateId: 'degraded', family: 'provider', evidence: evidence('wf-deg') },
      { stateId: 'error', family: 'adverse', evidence: evidence('wf-err') },
      {
        stateId: 'indeterminate',
        family: 'recovery',
        evidence: evidence('wf-ind'),
      },
    ],
    criteria: [
      {
        id: 'c-1',
        kind: 'success',
        metric: 'task_completion',
        target: '>=95%',
      },
      {
        id: 'c-2',
        kind: 'recovery',
        metric: 'recovery_time_s',
        target: '<=60',
      },
    ],
    accessibilityReviewRef: 'a11y-1',
    localisationReviewRef: 'l10n-1',
    productionSupportEvidenceRef: 'support-1',
    approvals: [{ role: 'product_owner', approverId: 'owner-1' }],
  };
}

/** A matrix with an evidenced cell per global criterion and every scenario. */
export function ux41CompleteMatrix(): ProfileCriterionMatrix {
  return {
    profileId: 'FIRST_SCHOOL_PORTAL_V1',
    journeyCriteria: [],
    cells: GLOBAL_CRITERIA.map((criterionId) => ({
      criterionId,
      applicability: 'EVIDENCED' as const,
      evidenceRef: `receipt-${criterionId}`,
      dependentClaims: [`claim-${criterionId}`],
    })),
    scenarios: MATRIX_SCENARIO_CLASSES.map((scenario) => ({
      scenario,
      evidenceRef: `scenario-${scenario}`,
    })),
  };
}

/** A semantic, accessible token change with no credential or WebView coupling. */
export function ux41CleanTokenChange(): TokenChange {
  return {
    tokens: [
      {
        name: 'color.text.primary',
        category: 'color',
        values: { light: '#111111', dark: '#f5f5f5', high_contrast: '#000000' },
      },
      {
        name: 'color.surface.base',
        category: 'color',
        values: { light: '#ffffff', dark: '#121212', high_contrast: '#ffffff' },
      },
    ],
    contrastPairs: [
      {
        id: 'body-text',
        kind: 'text',
        foreground: 'color.text.primary',
        background: 'color.surface.base',
      },
    ],
    addedDependencies: [],
    webStorageKeys: ['bp.web.theme'],
    nativeStorageKeys: ['bp.native.theme'],
    artifacts: ['{"color.text.primary":"#111111"}'],
  };
}

export const UX41_CREDENTIAL_CANARY = 'canary-7f3a';
