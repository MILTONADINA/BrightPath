import { fakeDb } from '../../departments/school-records/school-record-fake-db.spec-helper';
import { seedWorld } from '../../departments/school-records/school-record-world.spec-helper';
import { subjectAssignmentScenarios } from './subject-assignment.scenario.spec-helper';

describe('feature-62 governed staff subject assignment', () => {
  const db = fakeDb();
  beforeAll(() => seedWorld(db.prisma));
  subjectAssignmentScenarios(() => db.prisma);
});
