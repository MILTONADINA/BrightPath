import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Reflector } from '@nestjs/core';
import { validateCatalogueEntry } from '../common/release-operation-catalogue.helper';
import { rolesHolding } from '../auth/role-grants/first-school-role.catalogue';
import { SCHOOL_CAPABILITY_KEY } from '../auth/role-grants/school-capability.guard';
import { LearnerOnboardController } from '../learner-onboard/learner-onboard.controller';
import { AcademicController } from '../academic.controller';
import { AcademicYearsCompatController } from '../academic/academic-years-compat.controller';
import { CalendarToolsController } from '../calendar/calendar-tools.controller';
import { buildExecutionRegistry } from '../release-authority/release-authority-execution-registry.helper';
import { handlerBindings } from './release-catalogue-binding.helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';
import {
  buildGateIndex,
  decideCatalogueGate,
} from './release-catalogue-gate.helper';

const binding = 'POST /api/v1/schools/:organizationId/learner-onboarding';
const operationId = 'learner.onboard.create';
const handler = LearnerOnboardController.prototype.onboard;
const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);

// Proposed profile fixture only: this is not a signed or activated release profile.
// The practice-root request list is outside this lane and needs CTO integration.
const firstSchoolProposedOperations = [operationId];

it('BP-LEARNER-ONBOARD-AC-001 has one exact scoped, idempotent business mapping', () => {
  const entries = RELEASE_CATALOGUE_ENTRIES.filter(
    (entry) => entry.requirement_id === 'BP-LEARNER-ONBOARD-001',
  );
  expect(entries).toHaveLength(1);
  expect(entries[0]).toMatchObject({
    catalogue_operation_id: operationId,
    binding,
    operation_class: 'BUSINESS_HTTP',
    scope_kind: 'TENANT_SCHOOL',
    authentication_class: 'USER',
    acceptance_ids: ['BP-LEARNER-ONBOARD-AC-001'],
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    semantic_digest: 'sem.v1:learner.onboard.create',
  });
  expect(validateCatalogueEntry(entries[0])).toEqual([]);
  const unmappedBindings = readFileSync(
    join(__dirname, '..', '..', 'release-catalogue-unmapped.baseline'),
    'utf8',
  ).split('\n');
  expect(unmappedBindings).not.toContain(binding);
  expect(handlerBindings(LearnerOnboardController, handler)).toEqual([binding]);
  expect(new Reflector().get(SCHOOL_CAPABILITY_KEY, handler)).toEqual([
    'BP-LEARNER-ONBOARD-001',
  ]);
  expect(rolesHolding('BP-LEARNER-ONBOARD-001')).toEqual([
    'school_administrator',
  ]);
  const registry = buildExecutionRegistry(RELEASE_CATALOGUE_ENTRIES, [
    { metatype: LearnerOnboardController, handlers: [handler] },
  ]);
  expect(registry.definitions.get(handler)).toMatchObject({
    operation_id: `backend:${binding}`,
    scope_kind: 'SCHOOL',
    authentication: 'USER',
    kind: 'HTTP',
    dependencies: [],
  });
});

it('proposed FIRST_SCHOOL_PORTAL_V1 admits the administrator operation only with its exact profile member', () => {
  expect(
    decideCatalogueGate({
      binding,
      index,
      admitted: new Set(firstSchoolProposedOperations),
    }),
  ).toEqual({
    allow: true,
    catalogue_operation_id: operationId,
    operation_class: 'BUSINESS_HTTP',
    via: 'MANIFEST',
  });
  for (const admitted of [
    new Set<string>(),
    new Set(['enrolment.membership.create']),
    new Set(firstSchoolProposedOperations.filter((id) => id !== operationId)),
  ]) {
    expect(decideCatalogueGate({ binding, index, admitted })).toMatchObject({
      allow: false,
      reason: 'NOT_ADMITTED',
      code: 'RELEASE.OPERATION.DISABLED',
    });
  }
  expect(decideCatalogueGate({ binding, index, admitted: null })).toMatchObject(
    {
      allow: false,
      code: 'RELEASE.AUTHORITY.UNAVAILABLE',
    },
  );
});

it('BP-ACADEMIC-CALENDAR-001 year-creation gap stays uncatalogued rather than admitting legacy writes', () => {
  for (const [controller, candidate] of [
    [
      CalendarToolsController,
      CalendarToolsController.prototype.createAcademicYearCalendar,
    ],
    [AcademicController, AcademicController.prototype.createYear],
    [
      AcademicYearsCompatController,
      AcademicYearsCompatController.prototype.create,
    ],
  ] as const) {
    const [candidateBinding] = handlerBindings(controller, candidate);
    expect(index.has(candidateBinding)).toBe(false);
    expect(
      decideCatalogueGate({
        binding: candidateBinding,
        index,
        admitted: new Set(firstSchoolProposedOperations),
      }),
    ).toMatchObject({ allow: false, reason: 'UNLISTED_BINDING' });
  }
});
