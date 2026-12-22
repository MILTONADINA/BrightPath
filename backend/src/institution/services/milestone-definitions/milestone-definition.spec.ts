import { fakeDb } from '../../../departments/school-records/school-record-fake-db.spec-helper';
import { seedWorld } from '../../../departments/school-records/school-record-world.spec-helper';
import { milestoneDefinitionScenarios } from './milestone-definition.scenario.spec-helper';

describe('feature-62 governed developmental milestone definition', () => {
  const db = fakeDb();
  beforeAll(() => seedWorld(db.prisma));
  milestoneDefinitionScenarios(() => db.prisma);
});
