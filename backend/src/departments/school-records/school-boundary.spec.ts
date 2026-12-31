import { schoolBoundaryScenarios } from './school-boundary.scenario.spec-helper';
import { fakeDb } from './school-record-fake-db.spec-helper';
import { seedWorld } from './school-record-world.spec-helper';

describe('feature-62 school boundary of governed school records', () => {
  const db = fakeDb();
  beforeAll(() => seedWorld(db.prisma));
  schoolBoundaryScenarios(() => db.prisma);
});
