import { achievementScenarios } from './learner-record-achievement.spec-helper';
import { memoryPrisma } from './learner-record-memory.spec-helper';
import { newWorld } from './learner-record-world.spec-helper';

describe('feature 03 J098 student achievement records', () => {
  achievementScenarios(async () => {
    const world = newWorld();
    return { prisma: memoryPrisma(world).prisma, world };
  });
});
