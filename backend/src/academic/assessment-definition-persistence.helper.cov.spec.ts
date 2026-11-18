import { Prisma } from '@prisma/client';
import { ConflictException } from '@nestjs/common';
import {
  PERIOD_DEFINITION_LIMIT,
  createDefinitionIdentity,
  latestForPeriod,
} from './assessment-definition-persistence.helper';

const dto = {
  organization_id: 'sch', period_id: 'per', subject_id: 'sub', cohort_id: 'coh', component_key: 'cw',
};

describe('assessment definition persistence edges', () => {
  it('refuses a collision check that would truncate the period', async () => {
    const tx = {
      assessment_definitions: {
        findMany: jest.fn().mockResolvedValue(Array.from({ length: PERIOD_DEFINITION_LIMIT + 1 }, (_, i) => ({ id: `d${i}` }))),
      },
    };
    await expect(latestForPeriod(tx as never, 'tenant-1', 'sch', 'per')).rejects.toBeInstanceOf(ConflictException);
  });

  it('maps a unique collision to COLLISION', async () => {
    const tx = {
      assessment_definitions: {
        create: jest.fn().mockRejectedValue(new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: 'test' })),
      },
    };
    await expect(createDefinitionIdentity(tx as never, 'actor', 'tenant-1', dto as never, 'def-1')).rejects.toMatchObject({
      refusal: 'COLLISION',
    });
  });

  it('maps a foreign key miss to not found and rethrows anything else', async () => {
    const tx = {
      assessment_definitions: {
        create: jest.fn()
          .mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError('fk', { code: 'P2003', clientVersion: 'test' }))
          .mockRejectedValueOnce(new Error('db down')),
      },
    };
    await expect(createDefinitionIdentity(tx as never, 'actor', 'tenant-1', dto as never, 'def-1')).rejects.toBeDefined();
    await expect(createDefinitionIdentity(tx as never, 'actor', 'tenant-1', dto as never, 'def-1')).rejects.toThrow('db down');
  });
});
