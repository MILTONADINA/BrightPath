import type { Type } from '@nestjs/common';
import { validateCatalogue } from '../../common/release-operation-catalogue.helper';
import { DepartmentMembershipController } from '../../departments/school-records/department-membership.controller';
import { RecordChoicesController } from '../../departments/school-records/record-choices.controller';
import { SubjectAssignmentController } from '../../hod/subject-assignments/subject-assignment.controller';
import { MilestoneDefinitionController } from '../../institution/services/milestone-definitions/milestone-definition.controller';
import { LearnerRecordController } from '../../students/learner-records/learner-record.controller';
import { compiledBindingsOf } from '../release-catalogue-binding.helper';
import { WAVE_A1_CATALOGUE_ENTRIES } from './wave-a1.entries';

const CONTROLLERS: Type[] = [
  DepartmentMembershipController,
  RecordChoicesController,
  SubjectAssignmentController,
  MilestoneDefinitionController,
  LearnerRecordController,
];

const compiled = compiledBindingsOf(
  CONTROLLERS.map((metatype) => ({
    metatype,
    handlers: Object.getOwnPropertyNames(metatype.prototype).map(
      (name): unknown => Reflect.get(metatype.prototype, name),
    ),
  })),
  'backend',
);

describe('wave a1 release catalogue fragment', () => {
  it('passes the catalogue checks, one complete entry for every route of the wave', () => {
    expect(compiled).toHaveLength(15);
    expect(
      validateCatalogue(WAVE_A1_CATALOGUE_ENTRIES, compiled, ['backend'])
        .findings,
    ).toEqual([]);
  });

  it('classes a write as an intent-idempotent effect and a list as a read', () => {
    for (const entry of WAVE_A1_CATALOGUE_ENTRIES) {
      const write = entry.binding.startsWith('POST ');
      expect([entry.effect_class, entry.idempotency]).toEqual(
        write ? ['ZERO_OR_ONE', 'INTENT_ID'] : ['NONE', 'NONE'],
      );
      expect(entry.gates).toContain('manifest-admission');
      expect(entry.boot_rule).toBeUndefined();
    }
  });
});
