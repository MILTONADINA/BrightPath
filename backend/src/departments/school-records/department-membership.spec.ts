import { fakeDb } from './school-record-fake-db.spec-helper';
import { departmentMembershipScenarios } from './department-membership.scenario.spec-helper';
import { seedWorld } from './school-record-world.spec-helper';

describe('feature-62 governed department membership', () => {
  const db = fakeDb();
  beforeAll(() => seedWorld(db.prisma));
  departmentMembershipScenarios(() => db.prisma);
});
