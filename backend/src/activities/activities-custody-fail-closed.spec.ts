import { Test, TestingModule } from '@nestjs/testing';
import { ActivityFactsReader } from './activities-facts.reader';
import { PrismaService } from '../prisma/prisma.service';
import {
  LEARNER_ID,
  SCOPE,
  mockPrisma,
} from './testing/activities-behaviour.fixtures';

/**
 * FR-002 custody fail-closed (BP-ACTIVITY-PARTICIPATION-RECORD-001). Only an
 * explicit, recognised resolved custody value counts as resolved; every other
 * or unknown value, and a missing guardian link, blocks. Absence of a
 * disputed/unknown marker never implies resolved.
 */

const LINK_ID = 'guardian-link-1';

describe('BPA-ACTIVITIES FR-002 custody fail-closed', () => {
  let reader: ActivityFactsReader;
  let prisma: ReturnType<typeof mockPrisma>;

  beforeEach(async () => {
    prisma = mockPrisma();
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        ActivityFactsReader,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    reader = moduleRef.get(ActivityFactsReader);
  });

  function links(...custodyValues: Array<string | null>) {
    prisma.student_guardians.findMany.mockResolvedValue(
      custodyValues.map((custody_rights, index) => ({
        id: index === 0 ? LINK_ID : `${LINK_ID}-${index}`,
        custody_rights,
      })),
    );
  }

  it.each(['full', 'partial', 'none'])(
    'FR-002: recognised custody value "%s" resolves custody and cites the guardian link',
    async (value) => {
      links(value);
      const fact = await reader.readCustody(SCOPE, LEARNER_ID);
      expect(fact).toMatchObject({ state: 'RESOLVED', custodyRef: LINK_ID });
    },
  );

  it.each([
    ['disputed', 'disputed'],
    ['unknown', 'unknown'],
    ['unrecognised free text', 'sole'],
    ['case-variant of a recognised value', 'Full'],
    ['null (never recorded)', null],
  ])('FR-002: custody value %s blocks as UNRESOLVED', async (_label, value) => {
    links(value);
    const fact = await reader.readCustody(SCOPE, LEARNER_ID);
    expect(fact).toMatchObject({ state: 'UNRESOLVED', custodyRef: null });
  });

  it('FR-002: a learner with no guardian links is UNRESOLVED, not resolved by default', async () => {
    links();
    const fact = await reader.readCustody(SCOPE, LEARNER_ID);
    expect(fact).toMatchObject({ state: 'UNRESOLVED', custodyRef: null });
  });

  it('FR-002: one unrecognised link among recognised links blocks the learner', async () => {
    links('full', 'disputed');
    const fact = await reader.readCustody(SCOPE, LEARNER_ID);
    expect(fact).toMatchObject({ state: 'UNRESOLVED', custodyRef: null });
  });

  it('FR-002: the custody read is tenant- and learner-scoped', async () => {
    links('full');
    await reader.readCustody(SCOPE, LEARNER_ID);
    expect(prisma.student_guardians.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: SCOPE.tenantId, student_id: LEARNER_ID },
      }),
    );
  });
});
