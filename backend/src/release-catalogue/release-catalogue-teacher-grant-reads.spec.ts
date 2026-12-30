import { AssessmentsReadController } from '../assessments/assessments-read.controller';
import { validateCatalogueEntry } from '../common/release-operation-catalogue.helper';
import { TEACHER_GRANT_READ_ENTRIES } from './fragments/teacher-grant-reads.entries';
import { handlerBindings } from './release-catalogue-binding.helper';
import {
  buildGateIndex,
  decideCatalogueGate,
  type CatalogueGateVerdict,
} from './release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';

/**
 * BP-RELEASE-AC-005: a read a teacher is admitted to by grant is classed in the
 * operation catalogue and is served only when the active manifest admits its
 * own operation id. That is not "disabled for every profile": the row cites a
 * list A requirement, which the release-root selectors take (PROVISIONAL,
 * features/feature-01-academic-publication.md FR-004).
 */

const READS = [
  {
    id: 'assessments.assessment.read',
    binding: 'GET /api/v1/assessments/:id',
    requirement: 'BP-GRADE-DRAFT-001',
    controller: AssessmentsReadController,
    handler: AssessmentsReadController.prototype.findOne,
  },
] as const;

const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);

function gate(
  binding: string,
  admitted: ReadonlySet<string> | null,
): CatalogueGateVerdict {
  return decideCatalogueGate({ binding, index, admitted });
}

it('the fragment and its literal copy hold the same entries', () => {
  const ids = READS.map((read) => read.id);
  expect(
    TEACHER_GRANT_READ_ENTRIES.map((e) => e.catalogue_operation_id),
  ).toEqual(ids);
  expect(
    RELEASE_CATALOGUE_ENTRIES.filter((e) =>
      (ids as readonly string[]).includes(e.catalogue_operation_id),
    ),
  ).toEqual(TEACHER_GRANT_READ_ENTRIES);
});

it.each(READS)(
  '$id is a complete read-only entry bound to $binding',
  ({ id, binding, requirement, controller, handler }) => {
    const entry = index.get(binding);
    expect(entry?.catalogue_operation_id).toBe(id);
    expect(entry!.requirement_id).toBe(requirement);
    expect(entry!.operation_class).toBe('BUSINESS_HTTP');
    expect(entry!.effect_class).toBe('NONE');
    expect(entry!.idempotency).toBe('NONE');
    expect(entry!.boot_rule).toBeUndefined();
    expect(validateCatalogueEntry(entry!)).toEqual([]);
    expect(handlerBindings(controller, handler)).toEqual([binding]);
  },
);

it.each(READS)(
  'BP-RELEASE-AC-005 $binding is never served without its own manifest admission',
  ({ id, binding }) => {
    expect(gate(binding, new Set())).toMatchObject({
      allow: false,
      reason: 'NOT_ADMITTED',
    });
    expect(gate(binding, new Set(['meta.health.liveness']))).toMatchObject({
      allow: false,
      reason: 'NOT_ADMITTED',
    });
    expect(gate(binding, null)).toMatchObject({
      allow: false,
      reason: 'AUTHORITY_UNAVAILABLE',
    });
    expect(gate(binding, new Set([id]))).toEqual({
      allow: true,
      catalogue_operation_id: id,
      operation_class: 'BUSINESS_HTTP',
      via: 'MANIFEST',
    });
  },
);
