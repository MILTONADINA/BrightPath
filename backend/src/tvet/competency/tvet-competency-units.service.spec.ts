import { auditFactsFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { PrismaService } from '../../prisma/prisma.service';
import type { TvetCompetencyCreateUnitVersionDto } from '../dto/tvet-competency-versions.dto';
import { tvetRuleFixture } from './tvet-competency-fixtures.spec-helper';
import { tvetCompetencyRequestDigest } from './tvet-competency-intent';
import type { TvetCompetencyActor } from './tvet-competency-scope';
import { TvetCompetencyUnitsService } from './tvet-competency-units.service';

jest.mock('../../common/capabilities/tvet-competency.capabilities', () => {
  const actual = jest.requireActual(
    '../../common/capabilities/tvet-competency.capabilities',
  );
  return {
    ...actual,
    assertTvetCompetencyCapability: (op: string, roles: string[]) =>
      actual.assertTvetCompetencyCapability(op, roles, {
        editor: [
          'tvet.competency.unit_version.create',
          'tvet.competency.unit_version.read',
        ],
      }),
  };
});

const { id: _id, version: _v, ...definition } = tvetRuleFixture();
const ruleRow = {
  id: 'rule-1',
  version_no: 1,
  definition,
  organization_id: 'org-1',
};

function makePrisma() {
  const prisma = {
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: 'org-1' }) },
    staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
    competency_rule_versions: {
      findFirst: jest.fn().mockResolvedValue(ruleRow),
    },
    competency_unit_versions: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      groupBy: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
    fn(prisma),
  );
  return prisma;
}

const actor: TvetCompetencyActor = {
  userId: 'user-1',
  roles: ['editor'],
  scope: { tenantWide: false, organizationIds: ['org-1'] },
} as unknown as TvetCompetencyActor;

const dto = {
  organization_id: 'org-1',
  intent_id: 'intent-1',
  rule_version_id: 'rule-1',
  learning_outcomes: ['LO1'],
  components: ['theory', 'practical'],
  required_evidence: [
    { component_key: 'theory', evidence_forms: ['written'] },
    { component_key: 'practical', evidence_forms: ['practical'] },
  ],
  provenance: { source: 'NQF', reference: 'U-1' },
} as unknown as TvetCompetencyCreateUnitVersionDto;

const digest = tvetCompetencyRequestDigest(
  'unit_version.create',
  { unit_key: 'U1' },
  dto,
);

function storedRow(over: Record<string, unknown> = {}) {
  return {
    id: 'uv-1',
    unit_key: 'U1',
    version_no: 1,
    request_digest: digest,
    ...over,
  };
}

describe('TvetCompetencyUnitsService', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let service: TvetCompetencyUnitsService;
  beforeEach(() => {
    prisma = makePrisma();
    service = new TvetCompetencyUnitsService(
      prisma as unknown as PrismaService,
    );
  });

  describe('createVersion', () => {
    it('denies by default when the caller holds no grant', async () => {
      await expect(
        service.createVersion('t1', 'U1', dto, { ...actor, roles: ['admin'] }),
      ).rejects.toMatchObject({
        code: ErrorCode.COMPETENCY_CAPABILITY_NOT_GRANTED,
      });
      expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
    });

    it('answers not-found for a school outside the caller scope', async () => {
      await expect(
        service.createVersion(
          't1',
          'U1',
          { ...dto, organization_id: 'org-2' },
          actor,
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('answers not-found for a non-operational school', async () => {
      prisma.organizations.findFirst.mockResolvedValue(null);
      await expect(
        service.createVersion('t1', 'U1', dto, actor),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('creates version 1 with an audit row, tenant and school scoped', async () => {
      prisma.competency_unit_versions.create.mockResolvedValue(storedRow());
      const view = await service.createVersion('t1', 'U1', dto, actor);
      expect(view).toEqual({
        id: 'uv-1',
        unit_key: 'U1',
        version_no: 1,
        state: expect.any(String),
      });
      expect(view).not.toHaveProperty('request_digest');
      const data = prisma.competency_unit_versions.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        tenant_id: 't1',
        organization_id: 'org-1',
        unit_key: 'U1',
        version_no: 1,
        created_by: 'staff-1',
        intent_id: 'intent-1',
        request_digest: digest,
      });
      expect(data).not.toHaveProperty('hours');
      expect(prisma.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 't1',
          school_id: 'org-1',
          action: 'tvet.competency.unit_version.create',
          resource_id: 'uv-1',
        }),
      });
      expect(prisma.staff.findFirst.mock.calls[0][0].where).toMatchObject({
        tenant_id: 't1',
        organization_id: 'org-1',
        user_id: 'user-1',
      });
    });

    it('persists hours when supplied', async () => {
      prisma.competency_unit_versions.create.mockResolvedValue(storedRow());
      await service.createVersion(
        't1',
        'U1',
        {
          ...dto,
          hours: [
            {
              component_key: 'practical',
              required: 10,
              unit: 'hours',
              source_rule_version_id: 'rule-1',
            },
          ],
        } as unknown as TvetCompetencyCreateUnitVersionDto,
        actor,
      );
      const data = prisma.competency_unit_versions.create.mock.calls[0][0].data;
      expect(data.hours).toEqual([
        {
          componentKey: 'practical',
          required: 10,
          unit: 'hours',
          sourceRuleVersionId: 'rule-1',
        },
      ]);
    });

    it('replays a stored intent without a new effect', async () => {
      prisma.competency_unit_versions.findFirst.mockResolvedValueOnce(
        storedRow(),
      );
      prisma.competency_unit_versions.groupBy.mockResolvedValue([
        { unit_key: 'U1', _max: { version_no: 2 } },
      ]);
      const view = await service.createVersion('t1', 'U1', dto, actor);
      expect(view.version_no).toBe(1);
      expect(prisma.competency_unit_versions.create).not.toHaveBeenCalled();
      expect(prisma.staff.findFirst).not.toHaveBeenCalled();
    });

    it('refuses an intent reused with different content', async () => {
      prisma.competency_unit_versions.findFirst.mockResolvedValueOnce(
        storedRow({ request_digest: 'other' }),
      );
      await expect(
        service.createVersion('t1', 'U1', dto, actor),
      ).rejects.toMatchObject({
        response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
      });
    });

    it('answers not-found when the actor has no staff row in the school', async () => {
      prisma.staff.findFirst.mockResolvedValue(null);
      await expect(
        service.createVersion('t1', 'U1', dto, actor),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('answers not-found for a missing or unapproved rule', async () => {
      prisma.competency_rule_versions.findFirst.mockResolvedValue(null);
      await expect(
        service.createVersion('t1', 'U1', dto, actor),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('reports a rule of another school as a wrong-school reference', async () => {
      prisma.competency_rule_versions.findFirst.mockResolvedValue({
        ...ruleRow,
        organization_id: 'org-9',
      });
      await expect(
        service.createVersion('t1', 'U1', dto, actor),
      ).rejects.toMatchObject({
        code: ErrorCode.COMPETENCY_UNIT_WRONG_SCHOOL_REFERENCE,
      });
    });

    it('returns the concurrent winner on a unique violation', async () => {
      prisma.competency_unit_versions.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(storedRow());
      prisma.$transaction.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('dup', {
          code: 'P2002',
          clientVersion: 'x',
        }),
      );
      const view = await service.createVersion('t1', 'U1', dto, actor);
      expect(view.id).toBe('uv-1');
    });

    it('reports a stale base when a unique violation has no winner', async () => {
      prisma.$transaction.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('dup', {
          code: 'P2002',
          clientVersion: 'x',
        }),
      );
      const err = await service
        .createVersion('t1', 'U1', dto, actor)
        .catch((e: unknown) => e);
      expect(err).toBeInstanceOf(DomainException);
      expect(err).toMatchObject({
        code: ErrorCode.COMPETENCY_UNIT_VERSION_STALE_BASE,
      });
    });

    it('rethrows unrelated transaction failures', async () => {
      prisma.$transaction.mockRejectedValue(new Error('boom'));
      await expect(
        service.createVersion('t1', 'U1', dto, actor),
      ).rejects.toThrow('boom');
    });
  });

  describe('listVersions', () => {
    it('denies by default without a read grant', async () => {
      await expect(
        service.listVersions(
          't1',
          null,
          { organization_id: 'org-1' } as never,
          { ...actor, roles: [] },
        ),
      ).rejects.toMatchObject({
        code: ErrorCode.COMPETENCY_CAPABILITY_NOT_GRANTED,
      });
    });

    it('pages a school-scoped list and derives state from the latest version', async () => {
      prisma.competency_unit_versions.findMany.mockResolvedValue([
        storedRow({ version_no: 2 }),
        storedRow({ id: 'uv-0', version_no: 1 }),
        storedRow({ id: 'uv-x', unit_key: 'U2', version_no: 1 }),
      ]);
      prisma.competency_unit_versions.count.mockResolvedValue(3);
      prisma.competency_unit_versions.groupBy.mockResolvedValue([
        { unit_key: 'U1', _max: { version_no: 2 } },
      ]);
      const res = await service.listVersions(
        't1',
        'U1',
        { organization_id: 'org-1', page: 2, limit: 500 } as never,
        actor,
      );
      expect(res).toMatchObject({ page: 2, limit: 100, total: 3 });
      expect(res.data).toHaveLength(3);
      expect(res.data[0].state).not.toEqual(res.data[1].state);
      const args = prisma.competency_unit_versions.findMany.mock.calls[0][0];
      expect(args.where).toEqual({
        tenant_id: 't1',
        organization_id: 'org-1',
        unit_key: 'U1',
      });
      expect(args).toMatchObject({ skip: 100, take: 100 });
      expect(
        prisma.competency_unit_versions.groupBy.mock.calls[0][0].where,
      ).toMatchObject({ tenant_id: 't1', organization_id: 'org-1' });
    });

    it('defaults paging and skips the latest lookup for an empty page', async () => {
      const res = await service.listVersions(
        't1',
        null,
        { organization_id: 'org-1' } as never,
        { ...actor, scope: { tenantWide: true, organizationIds: [] } } as never,
      );
      expect(res).toEqual({ data: [], page: 1, limit: 50, total: 0 });
      expect(
        prisma.competency_unit_versions.findMany.mock.calls[0][0].where,
      ).not.toHaveProperty('unit_key');
      expect(prisma.competency_unit_versions.groupBy).not.toHaveBeenCalled();
    });
  });
});
