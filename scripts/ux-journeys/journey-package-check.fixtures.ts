/**
 * Shared fixtures for the feature 41 FR-001..FR-003 / US-41.1 / US-41.2 row
 * tests. A complete package and a complete matrix pass; each test removes or
 * corrupts exactly one element and expects that element to be named.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { after } from 'node:test';
import os from 'node:os';
import path from 'node:path';
import type { JourneyPackage } from '../../backend/src/common/ux-journeys/journey-package.policy';
import {
  GLOBAL_CRITERIA,
  MATRIX_SCENARIO_CLASSES,
  ProfileCriterionMatrix,
} from '../../backend/src/common/ux-journeys/profile-matrix.policy';
import {
  DEFAULT_MATRICES_DIR,
  DEFAULT_PACKAGES_DIR,
  JOURNEY_PACKAGE_INDEX_SCHEMA,
  PROFILE_MATRIX_INDEX_SCHEMA,
} from './journey-package-check.lib';

export function completePackage(): JourneyPackage {
  const designed = (id: string) => ({ id, kind: 'designed_wireframe' as const });
  return {
    journeyId: 'J-ATTENDANCE-MARK',
    authorId: 'ux-author',
    actorContext: {
      actor: 'teacher',
      profileId: 'FIRST_SCHOOL_PORTAL_V1',
      evidenceIds: ['RES-001'],
    },
    wireflowRef: 'WF-001',
    wireframes: [
      { stateId: 'normal', family: 'normal', evidence: designed('W-1') },
      { stateId: 'degraded', family: 'adverse', evidence: designed('W-2') },
      { stateId: 'error', family: 'adverse', evidence: designed('W-3') },
      { stateId: 'offline', family: 'offline', evidence: designed('W-4') },
      {
        stateId: 'indeterminate',
        family: 'provider',
        evidence: designed('W-5'),
      },
      { stateId: 'recovery', family: 'recovery', evidence: designed('W-6') },
    ],
    criteria: [
      { id: 'C-1', kind: 'success', metric: 'completion', target: '>=95%' },
      { id: 'C-2', kind: 'recovery', metric: 'recovered', target: '>=99%' },
    ],
    accessibilityReviewRef: 'A11Y-1',
    localisationReviewRef: 'L10N-1',
    productionSupportEvidenceRef: 'SUP-1',
    applicableOwnerRoles: ['privacy'],
    approvals: [
      { role: 'product_owner', approverId: 'po-1' },
      { role: 'privacy', approverId: 'dpo-1' },
    ],
  };
}

export const JOURNEY_CRITERIA = ['BP-UX-JOURNEY-PACKAGE-AC-001'];

export function completeMatrix(): ProfileCriterionMatrix {
  return {
    profileId: 'FIRST_SCHOOL_PORTAL_V1',
    journeyCriteria: [...JOURNEY_CRITERIA],
    cells: [...GLOBAL_CRITERIA, ...JOURNEY_CRITERIA].map((criterionId) => ({
      criterionId,
      applicability: 'EVIDENCED' as const,
      evidenceRef: `EVID-${criterionId}`,
      dependentClaims: [`claim:${criterionId}`],
    })),
    scenarios: MATRIX_SCENARIO_CLASSES.map((scenario) => ({
      scenario,
      evidenceRef: `SCN-${scenario}`,
    })),
  };
}

/** A throwaway repository root holding the given records. */
export function fixtureRepo(input: {
  packages?: Record<string, unknown>;
  matrices?: Record<string, unknown>;
  files?: Record<string, string>;
}): string {
  const root = mkdtempSync(path.join(os.tmpdir(), 'bp-ux-journeys-'));
  after(() => rmSync(root, { recursive: true, force: true }));
  const write = (rel: string, body: string) => {
    const abs = path.join(root, rel);
    mkdirSync(path.dirname(abs), { recursive: true });
    writeFileSync(abs, body);
  };
  const packages = input.packages ?? {};
  const matrices = input.matrices ?? {};
  write(
    `${DEFAULT_PACKAGES_DIR}/index.json`,
    JSON.stringify({
      schema: JOURNEY_PACKAGE_INDEX_SCHEMA,
      packages: Object.keys(packages),
    })
  );
  write(
    `${DEFAULT_MATRICES_DIR}/index.json`,
    JSON.stringify({
      schema: PROFILE_MATRIX_INDEX_SCHEMA,
      matrices: Object.keys(matrices),
    })
  );
  for (const [name, value] of Object.entries(packages)) {
    write(`${DEFAULT_PACKAGES_DIR}/${name}`, JSON.stringify(value));
  }
  for (const [name, value] of Object.entries(matrices)) {
    write(`${DEFAULT_MATRICES_DIR}/${name}`, JSON.stringify(value));
  }
  for (const [rel, body] of Object.entries(input.files ?? {})) write(rel, body);
  return root;
}
