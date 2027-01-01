/**
 * Feature 39 FR-007/FR-008: every wave c1 route has one complete catalogue
 * entry, none is admitted, and the shared catalogue carries the same entries.
 */
import { RequestMethod, type Type } from '@nestjs/common';
import { AlumniWirePrerequisitesController } from '../../alumni-outcomes/alumni-wire-prerequisites.controller';
import { AlumniCostApprovalController } from '../../alumni/governed-policies/cost-approval.controller';
import { AlumniDirectoryDisclosurePolicyController } from '../../alumni/governed-policies/directory-disclosure-policy.controller';
import {
  gateOperation,
  validateCatalogue,
} from '../../common/release-operation-catalogue.helper';
import { TvetAssessorQualificationController } from '../../tvet/tvet-assessor-qualification.controller';
import { TvetPlacementRecordController } from '../../tvet/tvet-placement-record.controller';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { WAVE_C1_CATALOGUE_ENTRIES } from './wave-c1.entries';

const CONTROLLERS: Type[] = [
  TvetAssessorQualificationController,
  TvetPlacementRecordController,
  AlumniDirectoryDisclosurePolicyController,
  AlumniCostApprovalController,
  AlumniWirePrerequisitesController,
];

/** `METHOD /api/v1/<path>` of every route handler of the controller. */
function bindingsOf(controller: Type): string[] {
  const base = String(Reflect.getMetadata('path', controller));
  return Object.getOwnPropertyNames(controller.prototype).flatMap((name) => {
    const handler: unknown = Object.getOwnPropertyDescriptor(
      controller.prototype,
      name,
    )?.value;
    if (typeof handler !== 'function') return [];
    const method: unknown = Reflect.getMetadata('method', handler);
    if (typeof method !== 'number') return [];
    const path = String(Reflect.getMetadata('path', handler));
    const suffix = path === '/' ? '' : `/${path}`;
    return [`${RequestMethod[method]} /api/v1/${base}${suffix}`];
  });
}

const compiled = CONTROLLERS.flatMap(bindingsOf);

describe('wave c1 release catalogue fragment', () => {
  it('holds exactly one entry for every route of the wave', () => {
    expect(compiled).toHaveLength(17);
    expect(WAVE_C1_CATALOGUE_ENTRIES.map((e) => e.binding).sort()).toEqual(
      [...compiled].sort(),
    );
  });

  it('passes the startup catalogue rules over those routes', () => {
    const verdict = validateCatalogue(
      WAVE_C1_CATALOGUE_ENTRIES,
      compiled.map((binding) => ({ binding, artifact_member: 'backend' })),
      ['backend'],
    );
    expect(verdict.findings).toEqual([]);
    expect(verdict.canonical_ids).toHaveLength(17);
  });

  it.each(WAVE_C1_CATALOGUE_ENTRIES.map((e) => [e.binding, e]))(
    '%s stays disabled while no manifest admits it',
    (binding, entry) => {
      expect(
        gateOperation({
          binding,
          catalogue: new Map([[binding, entry]]),
          admitted: new Set(),
        }),
      ).toEqual({
        allow: false,
        code: 'RELEASE.OPERATION.DISABLED',
        reason: 'NOT_ADMITTED',
      });
    },
  );

  it('is carried unchanged, once each, by the shared catalogue', () => {
    for (const entry of WAVE_C1_CATALOGUE_ENTRIES) {
      expect(
        RELEASE_CATALOGUE_ENTRIES.filter(
          (shared) =>
            shared.binding === entry.binding ||
            shared.catalogue_operation_id === entry.catalogue_operation_id,
        ),
      ).toEqual([entry]);
    }
  });
});
