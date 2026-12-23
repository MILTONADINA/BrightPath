/**
 * Wave b's release-catalogue entries (feature 39 FR-007/FR-008): one per new
 * route, each complete by the catalogue's own validation, none admitted.
 */
import 'reflect-metadata';
import { RequestMethod, type Type } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { OperationEvidencePublicationsController } from '../../audit/operation-evidence-publications.controller';
import { LIST_A_OPERATION_IDS } from '../../auth/role-grants/first-school-role.catalogue';
import { authenticationClassEntryFindings } from '../../common/release-operation-authentication-class.helper';
import {
  gateOperation,
  validateCatalogueEntry,
} from '../../common/release-operation-catalogue.helper';
import { RedirectAllowlistLifecycleController } from '../../common/security-content/redirect-allowlist-lifecycle.controller';
import { SecurityProfileLifecycleController } from '../../common/session-custody/security-profile-lifecycle.controller';
import { ReportCardDeliveryDraftController } from '../../record-boundaries/report-cards/report-card-delivery-draft.controller';
import { ReportCardDeliveryObservationController } from '../../record-boundaries/report-cards/report-card-delivery-observation.controller';
import { ReportCardDeliveryPolicyController } from '../../record-boundaries/report-cards/report-card-delivery-policy.controller';
import { FacilitySafetyDecisionsController } from '../../security-ops/facility-safety-decisions.controller';
import { SecurityEntryProceduresController } from '../../security-ops/security-entry-procedures.controller';
import { SecurityGovernedController } from '../../security-ops/security-governed.controller';
import { SecurityRetentionPoliciesController } from '../../security-ops/security-retention-policies.controller';
import { SecurityRoundAssignmentsController } from '../../security-ops/security-round-assignments.controller';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { WAVE_B_ENTRIES } from './wave-b.entries';

/** Every route of these controllers is new in this wave. */
const CONTROLLERS: Type<object>[] = [
  FacilitySafetyDecisionsController,
  OperationEvidencePublicationsController,
  RedirectAllowlistLifecycleController,
  ReportCardDeliveryDraftController,
  ReportCardDeliveryObservationController,
  ReportCardDeliveryPolicyController,
  SecurityEntryProceduresController,
  SecurityGovernedController,
  SecurityProfileLifecycleController,
  SecurityRetentionPoliciesController,
  SecurityRoundAssignmentsController,
];
/** Added to controllers that already existed. */
const ADDED = [
  'POST /api/v1/offline/boundaries',
  'POST /api/v1/sync/retained-reports',
];

function bindingsOf(controller: Type<object>): string[] {
  const base = String(Reflect.getMetadata(PATH_METADATA, controller));
  const prototype: object = controller.prototype;
  return Object.getOwnPropertyNames(prototype).flatMap((name) => {
    const handler: unknown = Reflect.get(prototype, name);
    if (typeof handler !== 'function') return [];
    const method: unknown = Reflect.getMetadata(METHOD_METADATA, handler);
    if (typeof method !== 'number') return [];
    const path =
      `/api/v1/${base}/${String(Reflect.getMetadata(PATH_METADATA, handler))}`
        .replace(/\/+/g, '/')
        .replace(/\/$/, '');
    return [`${RequestMethod[method]} ${path}`];
  });
}

const ids = WAVE_B_ENTRIES.map((entry) => entry.catalogue_operation_id);

it('holds one entry for every new route of the wave and no other', () => {
  const routes = [...CONTROLLERS.flatMap(bindingsOf), ...ADDED].sort();
  expect(routes).toHaveLength(38);
  expect(WAVE_B_ENTRIES.map((entry) => entry.binding).sort()).toEqual(routes);
  expect(new Set(ids).size).toBe(ids.length);
});

it('passes the catalogue own validation for every entry', () => {
  expect(WAVE_B_ENTRIES).toHaveLength(38);
  expect(
    WAVE_B_ENTRIES.flatMap((entry) => [
      ...validateCatalogueEntry(entry),
      ...authenticationClassEntryFindings(entry),
    ]),
  ).toEqual([]);
});

it('is picked up by no derived release list: no first-school or TCB requirement', () => {
  // backend/scripts/hosted-release-root.cjs admits every entry whose
  // requirement is in list A or the release TCB.
  const derived = new Set<string>([
    ...LIST_A_OPERATION_IDS,
    'BP-RELEASE-TCB-001',
  ]);
  expect(WAVE_B_ENTRIES).toHaveLength(38);
  expect(
    WAVE_B_ENTRIES.filter((entry) => derived.has(entry.requirement_id)),
  ).toEqual([]);
});

it('admits nothing: each entry is refused until a manifest names it', () => {
  const catalogue = new Map(
    RELEASE_CATALOGUE_ENTRIES.map((entry) => [entry.binding, entry]),
  );
  const answers = WAVE_B_ENTRIES.map((entry) =>
    gateOperation({
      binding: entry.binding,
      catalogue,
      admitted: new Set<string>(),
    }),
  );
  expect(answers).toHaveLength(38);
  for (const answer of answers) {
    expect(answer).toMatchObject({
      allow: false,
      code: 'RELEASE.OPERATION.DISABLED',
      reason: 'NOT_ADMITTED',
    });
  }
});

it('is what the shared catalogue holds for these routes', () => {
  const bindings = new Set(WAVE_B_ENTRIES.map((entry) => entry.binding));
  const shared = RELEASE_CATALOGUE_ENTRIES.filter(
    (entry) =>
      bindings.has(entry.binding) || ids.includes(entry.catalogue_operation_id),
  );
  expect(shared).toHaveLength(38);
  expect(shared).toEqual(WAVE_B_ENTRIES);
});
