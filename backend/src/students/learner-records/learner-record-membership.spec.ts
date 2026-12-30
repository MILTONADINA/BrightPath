import { membershipScenarios } from './learner-record-membership.spec-helper';
import { memoryPrisma } from './learner-record-memory.spec-helper';
import { newWorld } from './learner-record-world.spec-helper';

describe('feature 03 J095 sports team membership records', () => {
  membershipScenarios(async () => {
    const world = newWorld();
    return { prisma: memoryPrisma(world).prisma, world };
  });
});
