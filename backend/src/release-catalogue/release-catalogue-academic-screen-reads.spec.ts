/**
 * Feature 31 B1231-AC1: the reads of the calendar, cohort and assignment
 * screens are classed in the operation catalogue and left disabled. Each cites
 * its own id pending registration (ledger BM-242), is on no release list, and
 * is served only when a manifest admits its own operation id.
 */
import { AcademicAssignmentVersionController } from '../academic-versions/academic-assignment-version.controller';
import { AcademicCalendarVersionController } from '../academic-versions/academic-calendar-version.controller';
import { AcademicCohortVersionController } from '../academic-versions/academic-cohort-version.controller';
import { validateCatalogueEntry } from '../common/release-operation-catalogue.helper';
import { handlerBindings } from './release-catalogue-binding.helper';
import {
  buildGateIndex,
  decideCatalogueGate,
} from './release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';

const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);

it.each([
  {
    id: 'academic.calendar.list',
    binding: 'GET /api/v1/academic/calendars',
    requirement: 'BP-ACADEMIC-CALENDAR-LIST-001',
    controller: AcademicCalendarVersionController,
    handler: AcademicCalendarVersionController.prototype.list,
  },
  {
    id: 'academic.calendar.validation_read',
    binding: 'GET /api/v1/academic/calendars/:id/validation',
    requirement: 'BP-ACADEMIC-CALENDAR-VALIDATION-001',
    controller: AcademicCalendarVersionController,
    handler: AcademicCalendarVersionController.prototype.validation,
  },
  {
    id: 'academic.cohort.list',
    binding: 'GET /api/v1/academic/cohorts',
    requirement: 'BP-ACADEMIC-COHORT-LIST-001',
    controller: AcademicCohortVersionController,
    handler: AcademicCohortVersionController.prototype.list,
  },
  {
    id: 'academic.assignment.list',
    binding: 'GET /api/v1/academic/assignments',
    requirement: 'BP-ACADEMIC-ASSIGNMENT-LIST-001',
    controller: AcademicAssignmentVersionController,
    handler: AcademicAssignmentVersionController.prototype.list,
  },
])(
  'B1231-AC1: $binding is catalogued and refused until its own id is admitted',
  (read) => {
    const entry = index.get(read.binding);
    expect(entry?.catalogue_operation_id).toBe(read.id);
    expect(entry!.requirement_id).toBe(read.requirement);
    expect(entry!.effect_class).toBe('NONE');
    expect(entry!.boot_rule).toBeUndefined();
    expect(validateCatalogueEntry(entry!)).toEqual([]);
    expect(handlerBindings(read.controller, read.handler)).toEqual([
      read.binding,
    ]);
    const verdict = (admitted: ReadonlySet<string> | null) =>
      decideCatalogueGate({ binding: read.binding, index, admitted });
    expect(verdict(null).allow).toBe(false);
    expect(verdict(new Set()).allow).toBe(false);
    expect(verdict(new Set([read.id])).allow).toBe(true);
  },
);
