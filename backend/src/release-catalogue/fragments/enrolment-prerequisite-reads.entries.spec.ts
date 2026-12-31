/**
 * FR-021 wiring: one exact DISABLED release-catalogue entry for each of the two
 * enrolment prerequisite reads, each passing the catalogue's own entry rules,
 * and the same entries carried by the shared catalogue.
 */
import 'reflect-metadata';
import { authenticationClassFindings } from '../../common/release-operation-authentication-class.helper';
import {
  validateCatalogue,
  validateCatalogueEntry,
} from '../../common/release-operation-catalogue.helper';
import { EnrolmentPrerequisiteKindReadsController } from '../../enrolment-prerequisite-reads/enrolment-prerequisite-kind-reads.controller';
import { EnrolmentPrerequisiteRecordReadsController } from '../../enrolment-prerequisite-reads/enrolment-prerequisite-record-reads.controller';
import { discoverReleaseControllers } from '../adr007-release-inventory.helper';
import { handlerBindings } from '../release-catalogue-binding.helper';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import {
  reachableIds,
  releaseLists,
} from '../release-catalogue-excluded-family.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { ENROLMENT_PREREQUISITE_READ_CATALOGUE_ENTRIES } from './enrolment-prerequisite-reads.entries';

const entries = ENROLMENT_PREREQUISITE_READ_CATALOGUE_ENTRIES;

const mounted = discoverReleaseControllers([
  EnrolmentPrerequisiteRecordReadsController,
  EnrolmentPrerequisiteKindReadsController,
])
  .flatMap((controller) =>
    controller.handlers.flatMap((handler) =>
      handlerBindings(controller.metatype, handler),
    ),
  )
  .sort();

describe('enrolment prerequisite reads release-catalogue entries', () => {
  it('holds exactly one entry for each of the two reads', () => {
    expect(mounted).toEqual([
      'GET /api/v1/enrolment-prerequisite-policies/published-kinds',
      'GET /api/v1/enrolment-prerequisites',
    ]);
    expect(entries.map((entry) => entry.binding).sort()).toEqual(mounted);
    expect(entries.map((entry) => entry.catalogue_operation_id).sort()).toEqual(
      [
        'enrolment.prerequisite-policy.published-kinds',
        'enrolment.prerequisite.list',
      ],
    );
  });

  it('passes the catalogue entry, authentication-class and dependency rules', () => {
    expect(entries.flatMap(validateCatalogueEntry)).toEqual([]);
    expect(authenticationClassFindings(entries)).toEqual([]);
    const verdict = validateCatalogue(
      entries,
      mounted.map((binding) => ({ binding, artifact_member: 'backend' })),
      ['backend'],
    );
    expect(verdict.findings).toEqual([]);
  });

  it('states each as a school-bound read under its own pending requirement', () => {
    expect(entries).toHaveLength(2);
    for (const entry of entries) {
      expect(entry).toMatchObject({
        requirement_id: 'BP-ENROLMENT-PREREQUISITE-READ-001',
        acceptance_ids: ['BP-ENROLMENT-PREREQUISITE-READ-AC-001'],
        scope_kind: 'TENANT_SCHOOL_RESOURCE',
        authentication_class: 'USER',
        effect_class: 'NONE',
        idempotency: 'NONE',
        gates: [
          'supabase-session',
          'school-capability',
          'tenant-school-predicate',
          'read-only',
          'manifest-admission',
        ],
      });
    }
  });

  it('states the school as the caller grant’s, never one the request names', () => {
    expect(entries).toHaveLength(2);
    for (const entry of entries) {
      expect(entry.resource_scope).not.toContain('query organization_id');
      expect(entry.resource_scope).toContain(
        'the one school of the caller school grant',
      );
    }
  });

  it('is carried unchanged by the shared catalogue, with no id or binding taken twice', () => {
    expect(entries).toHaveLength(2);
    for (const entry of entries) {
      const shared = RELEASE_CATALOGUE_ENTRIES.filter(
        (candidate) =>
          candidate.catalogue_operation_id === entry.catalogue_operation_id ||
          candidate.binding === entry.binding,
      );
      expect(shared).toEqual([entry]);
    }
  });

  it('is selected by no release list, unlike the write it serves', () => {
    const reachable = reachableIds(RELEASE_CATALOGUE_ENTRIES, releaseLists());
    // The write is on list A, so the selection below is not an empty one.
    expect(reachable.has('enrolment.prerequisite.authorize')).toBe(true);
    expect(entries).toHaveLength(2);
    expect(
      entries
        .map((entry) => entry.catalogue_operation_id)
        .filter((id) => reachable.has(id)),
    ).toEqual([]);
  });

  it('leaves both reads disabled: nothing admitted means refused', () => {
    const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
    expect(mounted).toHaveLength(2);
    for (const binding of mounted) {
      expect(
        decideCatalogueGate({ binding, index, admitted: new Set() }),
      ).toMatchObject({
        allow: false,
        code: 'RELEASE.OPERATION.DISABLED',
        // Listed and not admitted, which an unlisted binding would not answer.
        reason: 'NOT_ADMITTED',
      });
    }
  });
});
