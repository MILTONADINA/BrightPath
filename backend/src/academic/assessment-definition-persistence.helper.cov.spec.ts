import { Prisma } from '@prisma/client';
import { AcademicStructureRefusalException } from './academic-structure.helper';
import { createDefinitionIdentity } from './assessment-definition-persistence.helper';

function error(code: string) {
  return new Prisma.PrismaClientKnownRequestError('fail', {
    code,
    clientVersion: 'test',
  });
}

describe('createDefinitionIdentity collisions', () => {
  const dto = {
    organization_id: 'org-1',
    period_id: 'per-1',
    subject_id: 'sub-1',
    cohort_id: 'coh-1',
    component_key: 'cw',
    policy_version_id: 'pol-1',
    max_score: '10.0000',
    unit: 'point',
    weight: '1.0000',
    assessment_date: '2026-03-01',
  };

  it('maps unique and foreign-key failures and rethrows the rest', async () => {
    const tx = {
      assessment_definitions: {
        create: jest
          .fn()
          .mockRejectedValueOnce(error('P2002'))
          .mockRejectedValueOnce(error('P2003'))
          .mockRejectedValueOnce(new Error('other')),
      },
    };
    await expect(
      createDefinitionIdentity(
        tx as never,
        'actor-1',
        'tenant-a',
        dto as never,
        'def-1',
      ),
    ).rejects.toBeInstanceOf(AcademicStructureRefusalException);
    await expect(
      createDefinitionIdentity(
        tx as never,
        'actor-1',
        'tenant-a',
        dto as never,
        'def-1',
      ),
    ).rejects.toMatchObject({
      message: expect.stringMatching(/not found/i),
    });
    await expect(
      createDefinitionIdentity(
        tx as never,
        'actor-1',
        'tenant-a',
        dto as never,
        'def-1',
      ),
    ).rejects.toThrow('other');
  });
});
