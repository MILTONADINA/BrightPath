import { NotFoundException } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  SCHOOL,
  makeTvetPrisma,
  tvetActor,
  tvetRuleDefinition,
  uniqueViolation,
} from './tvet-competency-prisma-mock.spec-helper';
import {
  assertTvetCompetencyStudent,
  isTvetCompetencyUniqueViolation,
  loadTvetCompetencyRule,
  requireTvetCompetencyStaff,
  resolveTvetCompetencySchool,
  tvetCompetencyJson,
} from './tvet-competency-scope';

describe('tvet competency scope', () => {
  describe('resolveTvetCompetencySchool', () => {
    it('refuses a school outside the actor role rows without querying', async () => {
      const prisma = makeTvetPrisma();
      await expect(
        resolveTvetCompetencySchool(prisma, 't1', 'other', tvetActor()),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
    });

    it('answers the same not-found for a non-operational school', async () => {
      const prisma = makeTvetPrisma();
      prisma.organizations.findFirst.mockResolvedValue(null);
      await expect(
        resolveTvetCompetencySchool(prisma, 't1', 'org1', tvetActor()),
      ).rejects.toBeInstanceOf(NotFoundException);
      const where = prisma.organizations.findFirst.mock.calls[0][0].where;
      expect(where).toMatchObject({ tenant_id: 't1', id: 'org1' });
    });

    it('accepts a covered operational school and a tenant-wide actor', async () => {
      const prisma = makeTvetPrisma();
      prisma.organizations.findFirst.mockResolvedValue({ id: 'org9' });
      await expect(
        resolveTvetCompetencySchool(prisma, 't1', 'org1', tvetActor()),
      ).resolves.toEqual(SCHOOL);
      await expect(
        resolveTvetCompetencySchool(
          prisma,
          't1',
          'org9',
          tvetActor({ scope: { tenantWide: true, organizationIds: [] } }),
        ),
      ).resolves.toEqual({ tenantId: 't1', organizationId: 'org9' });
    });
  });

  describe('requireTvetCompetencyStaff', () => {
    it('predicates tenant, school and live row; returns the staff id', async () => {
      const prisma = makeTvetPrisma();
      prisma.staff.findFirst.mockResolvedValue({ id: 's1' });
      await expect(
        requireTvetCompetencyStaff(prisma, SCHOOL, 'u1'),
      ).resolves.toBe('s1');
      expect(prisma.staff.findFirst.mock.calls[0][0].where).toEqual({
        user_id: 'u1',
        tenant_id: 't1',
        organization_id: 'org1',
        deleted_at: null,
      });
    });

    it('is not-found when the actor has no staff row in the school', async () => {
      const prisma = makeTvetPrisma();
      prisma.staff.findFirst.mockResolvedValue(null);
      await expect(
        requireTvetCompetencyStaff(prisma, SCHOOL, 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('loadTvetCompetencyRule', () => {
    it('loads only an approved rule of this exact school and parses it', async () => {
      const prisma = makeTvetPrisma();
      prisma.competency_rule_versions.findFirst.mockResolvedValue({
        id: 'r1',
        version_no: 2,
        definition: tvetRuleDefinition(),
      });
      const rule = await loadTvetCompetencyRule(prisma, SCHOOL, 'r1');
      expect(rule).toMatchObject({ id: 'r1', version: 2 });
      expect(
        prisma.competency_rule_versions.findFirst.mock.calls[0][0].where,
      ).toEqual({
        id: 'r1',
        tenant_id: 't1',
        organization_id: 'org1',
        approved_at: { not: null },
      });
    });

    it('is not-found for an unapproved or foreign rule', async () => {
      const prisma = makeTvetPrisma();
      prisma.competency_rule_versions.findFirst.mockResolvedValue(null);
      await expect(
        loadTvetCompetencyRule(prisma, SCHOOL, 'r1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('rejects a stored definition that does not parse', async () => {
      const prisma = makeTvetPrisma();
      prisma.competency_rule_versions.findFirst.mockResolvedValue({
        id: 'r1',
        version_no: 1,
        definition: { vocabulary: null },
      });
      await expect(
        loadTvetCompetencyRule(prisma, SCHOOL, 'r1'),
      ).rejects.toMatchObject({
        code: ErrorCode.COMPETENCY_RULE_INVALID,
      } satisfies Partial<DomainException>);
    });
  });

  describe('assertTvetCompetencyStudent', () => {
    it('predicates tenant, school and non-deleted student', async () => {
      const prisma = makeTvetPrisma();
      prisma.students.findFirst.mockResolvedValue({ id: 'st1' });
      await assertTvetCompetencyStudent(prisma, SCHOOL, 'st1');
      expect(prisma.students.findFirst.mock.calls[0][0].where).toEqual({
        id: 'st1',
        tenant_id: 't1',
        organization_id: 'org1',
        deleted_at: null,
      });
    });

    it('is not-found for an unknown or other-school student', async () => {
      const prisma = makeTvetPrisma();
      prisma.students.findFirst.mockResolvedValue(null);
      await expect(
        assertTvetCompetencyStudent(prisma, SCHOOL, 'st1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  it('recognises only a P2002 known request error as a unique violation', () => {
    expect(isTvetCompetencyUniqueViolation(uniqueViolation())).toBe(true);
    expect(isTvetCompetencyUniqueViolation(new Error('x'))).toBe(false);
    expect(isTvetCompetencyUniqueViolation(null)).toBe(false);
  });

  it('round-trips values to plain JSON (drops undefined and Dates become strings)', () => {
    expect(tvetCompetencyJson({ a: 1, b: undefined, d: new Date(0) })).toEqual({
      a: 1,
      d: '1970-01-01T00:00:00.000Z',
    });
  });
});
