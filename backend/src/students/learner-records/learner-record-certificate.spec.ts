import { certificateScenarios } from './learner-record-certificate.spec-helper';
import { memoryPrisma } from './learner-record-memory.spec-helper';
import { newWorld } from './learner-record-world.spec-helper';

describe('feature 03 J099 student certificate records', () => {
  certificateScenarios(async () => {
    const world = newWorld();
    return { prisma: memoryPrisma(world).prisma, world };
  });
});
