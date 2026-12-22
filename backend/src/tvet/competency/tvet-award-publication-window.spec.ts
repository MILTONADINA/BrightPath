import { loadTvetAwardRule } from './tvet-competency-awards.helper';
import {
  makeTvetPrisma,
  tvetRuleDefinition,
} from './tvet-competency-prisma-mock.spec-helper';
import { loadTvetCompetencyRule } from './tvet-competency-scope';

const school = { tenantId: 'tenant-1', organizationId: 'school-1' };
const at = new Date('2026-12-22T12:00:00Z');
describe('J160 new award evaluations respect publication windows; history stays pinned', () => {
  beforeEach(() => jest.useFakeTimers().setSystemTime(at));
  afterEach(() => jest.useRealTimers());
  it.each([
    { effective_from: '2026-12-23T00:00:00Z', effective_until: null },
    {
      effective_from: '2026-12-01T00:00:00Z',
      effective_until: at.toISOString(),
    },
    { effective_from: 'invalid', effective_until: null },
  ])(
    'refuses the selected publication outside its window %j',
    async (publication) => {
      const prisma = makeTvetPrisma();
      prisma.competency_rule_versions.findFirst.mockResolvedValue({
        id: 'rule-1',
        version_no: 1,
        definition: tvetRuleDefinition({ publication }),
      });
      await expect(
        loadTvetAwardRule(prisma, school, 'programme-1'),
      ).rejects.toMatchObject({
        response: { code: 'COMPETENCY.RULE.NOT_EFFECTIVE' },
      });
    },
  );
  it('accepts a selected currently effective publication without supplying policy values', async () => {
    const prisma = makeTvetPrisma();
    prisma.competency_rule_versions.findFirst.mockResolvedValue({
      id: 'rule-1',
      version_no: 1,
      definition: tvetRuleDefinition({
        publication: {
          effective_from: at.toISOString(),
          effective_until: null,
        },
      }),
    });
    await expect(
      loadTvetAwardRule(prisma, school, 'programme-1'),
    ).resolves.toMatchObject({ id: 'rule-1', version: 1 });
  });
  it('still reads the original recorded rule after its adoption window expires', async () => {
    const prisma = makeTvetPrisma();
    prisma.competency_rule_versions.findFirst.mockResolvedValue({
      id: 'rule-1',
      version_no: 1,
      definition: tvetRuleDefinition({
        publication: {
          effective_from: '2026-01-01T00:00:00Z',
          effective_until: at.toISOString(),
        },
      }),
    });
    await expect(
      loadTvetCompetencyRule(prisma, school, 'rule-1'),
    ).resolves.toMatchObject({ id: 'rule-1', version: 1 });
    expect(prisma.competency_rule_versions.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'rule-1',
        tenant_id: school.tenantId,
        organization_id: school.organizationId,
        approved_at: { not: null },
      },
      select: { id: true, version_no: true, definition: true },
    });
  });
});
