import {
  BadRequestException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { TvetCertificationDecisionController } from './tvet-certification-decision.controller';
import { TvetLogbookSyncController } from './tvet-logbook-sync.controller';
import { TvetPlacementEvidenceController } from './tvet-placement-evidence.controller';
import { TvetSupervisorViewController } from './tvet-supervisor-view.controller';
import { TvetPlacementResultController } from './tvet-placement-result.controller';
import { TvetPlacementResultService } from './tvet-placement-result.service';
import { TvetPlacementOutcomeController } from './tvet-placement-outcome.controller';
import { TvetPlacementResultAppealController } from './tvet-placement-result-appeal.controller';
import { readPlacementEvidenceGaps } from './tvet-placement-evidence-read.helper';
import { listPlacementOutcomes } from './tvet-placement-outcome-read.helper';
import { listPlacementResultAppeals } from './tvet-placement-result-appeal-read.helper';

jest.mock('./tvet-placement-evidence-read.helper', () => ({
  readPlacementEvidenceGaps: jest.fn().mockResolvedValue({ gaps: [] }),
}));
jest.mock('./tvet-placement-outcome-read.helper', () => ({
  listPlacementOutcomes: jest.fn().mockResolvedValue({ items: [] }),
}));
jest.mock('./tvet-placement-result-appeal-read.helper', () => ({
  listPlacementResultAppeals: jest.fn().mockResolvedValue({ items: [] }),
}));

const ID = '11111111-1111-4111-8111-111111111111';
const req = (over: Record<string, unknown> = {}) =>
  ({
    user: { sub: 'user-1', tenant_id: 't1' },
    authorizedRoles: ['tvet_registrar'],
    authorizedRoleRows: [{ role: 'tvet_registrar', organization_id: 'org-1' }],
    headers: {},
    ...over,
  }) as never;
const orgScope = { tenantWide: false, organizationIds: ['org-1'] };
const ok = () => jest.fn().mockResolvedValue({ ok: true });

describe('TVET placement route controllers', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('certification decision', () => {
    const scoped = (headers: Record<string, unknown>) =>
      req({
        headers,
        institutionRulesScope: { tenantId: 't1', organizationIds: ['org-1'] },
      });

    it('records under the scoped rules context with an idempotency key', async () => {
      const decisions = { record: ok() };
      const c = new TvetCertificationDecisionController(decisions as never);
      const dto = { organization_id: 'org-1' } as never;
      await expect(
        c.record(scoped({ 'idempotency-key': 'k1' }), ID, dto),
      ).resolves.toEqual({ ok: true });
      expect(decisions.record).toHaveBeenCalledWith(
        { tenantId: 't1', userId: 'user-1', organizationId: 'org-1' },
        ID,
        dto,
      );
    });

    it('refuses a missing idempotency key and an out-of-scope school', () => {
      const decisions = { record: ok() };
      const c = new TvetCertificationDecisionController(decisions as never);
      expect(() =>
        c.record(scoped({}), ID, { organization_id: 'org-1' } as never),
      ).toThrow(BadRequestException);
      expect(() =>
        c.record(scoped({ 'idempotency-key': 'k' }), ID, {
          organization_id: 'org-9',
        } as never),
      ).toThrow(NotFoundException);
      expect(decisions.record).not.toHaveBeenCalled();
    });
  });

  describe('logbook sync', () => {
    it('passes the learner owner context to sync and device acks', async () => {
      const logSync = { sync: ok(), deviceAcks: ok() };
      const c = new TvetLogbookSyncController(logSync as never);
      const dto = { entry_id: 'e1' } as never;
      await c.sync(ID, dto, req());
      const [, ctx] = logSync.sync.mock.calls[0];
      expect(logSync.sync).toHaveBeenCalledWith(ID, expect.any(Object), dto);
      expect(ctx).toMatchObject({ tenantId: 't1', userId: 'user-1' });
      await c.deviceAcks(ID, { limit: 5 } as never, req());
      expect(logSync.deviceAcks).toHaveBeenCalledWith(
        ID,
        expect.objectContaining({ tenantId: 't1' }),
        { limit: 5 },
      );
    });
  });

  describe('supervisor view', () => {
    it('reads under the caller owner context', async () => {
      const views = { view: ok() };
      const c = new TvetSupervisorViewController(views as never);
      await c.view(ID, {} as never, req());
      expect(views.view).toHaveBeenCalledWith(
        ID,
        expect.objectContaining({ tenantId: 't1', userId: 'user-1' }),
        {},
      );
    });
  });

  describe('placement evidence', () => {
    const make = () => {
      const evidence = {
        publishPlanObligations: ok(),
        publishRequirement: ok(),
        recordEvidence: ok(),
      };
      const prisma = {};
      const grants = {};
      return {
        evidence,
        prisma,
        grants,
        c: new TvetPlacementEvidenceController(
          evidence as never,
          prisma as never,
          grants as never,
        ),
      };
    };

    it('reads gaps under the guard-filtered school scope', async () => {
      const { c, prisma, grants } = make();
      await c.evidenceGaps(ID, req());
      expect(readPlacementEvidenceGaps).toHaveBeenCalledWith(
        prisma,
        grants,
        ID,
        { tenantId: 't1', actorId: 'user-1', organizationScope: orgScope },
      );
    });

    it('fails closed to an empty scope without role rows', async () => {
      const { c } = make();
      await c.evidenceGaps(ID, req({ authorizedRoleRows: undefined }));
      expect(
        (readPlacementEvidenceGaps as jest.Mock).mock.calls[0][3]
          .organizationScope,
      ).toEqual({ tenantWide: false, organizationIds: [] });
    });

    it('publishes obligations, requirements and evidence for the caller', async () => {
      const { c, evidence } = make();
      const dto = { x: 1 } as never;
      await c.publishPlanObligations(ID, dto, req());
      expect(evidence.publishPlanObligations).toHaveBeenCalledWith(
        ID,
        't1',
        'user-1',
        dto,
        orgScope,
      );
      await c.publishRequirement(dto, req());
      expect(evidence.publishRequirement).toHaveBeenCalledWith(
        't1',
        'user-1',
        dto,
      );
      await c.recordEvidence(dto, req());
      expect(evidence.recordEvidence).toHaveBeenCalledWith('t1', 'user-1', dto);
    });

    it('rejects an unauthenticated caller before any write', () => {
      const { c, evidence } = make();
      expect(() =>
        c.recordEvidence({} as never, req({ user: undefined })),
      ).toThrow(ForbiddenException);
      expect(evidence.recordEvidence).not.toHaveBeenCalled();
    });
  });

  describe('outcome and appeal list reads', () => {
    it('lists outcomes under the caller scope', async () => {
      const prisma = {};
      const grants = {};
      const c = new TvetPlacementOutcomeController(
        {} as never,
        prisma as never,
        grants as never,
      );
      await c.list(ID, { limit: 3 } as never, req());
      expect(listPlacementOutcomes).toHaveBeenCalledWith(
        prisma,
        grants,
        ID,
        { limit: 3 },
        { tenantId: 't1', actorId: 'user-1', organizationScope: orgScope },
      );
    });

    it('lists appeals under the caller scope', async () => {
      const prisma = {};
      const grants = {};
      const c = new TvetPlacementResultAppealController(
        {} as never,
        prisma as never,
        grants as never,
      );
      await c.list(ID, {} as never, req());
      expect(listPlacementResultAppeals).toHaveBeenCalledWith(
        prisma,
        grants,
        ID,
        {},
        { tenantId: 't1', actorId: 'user-1', organizationScope: orgScope },
      );
    });
  });

  describe('placement result history and projection', () => {
    const placementRow = {
      student_id: 's1',
      students: { organization_id: 'org-1' },
      student_program_enrollments: { program_id: 'p1' },
    };
    const makePrisma = () => ({
      industry_attachments: {
        findFirst: jest.fn().mockResolvedValue(placementRow),
      },
      placement_result_versions: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
      },
      placement_outcomes: { findFirst: jest.fn() },
      placement_result_appeals: { findFirst: jest.fn() },
    });
    const build = (prisma: ReturnType<typeof makePrisma>) => {
      const svc = new TvetPlacementResultService(
        prisma as never,
        {} as never,
        {} as never,
        {} as never,
      );
      return new TvetPlacementResultController(svc, {} as never, {} as never);
    };
    const rowWhere = {
      tenant_id: 't1',
      organization_id: 'org-1',
      placement_id: ID,
    };

    it('pages history newest first with a keyset cursor and a 100 cap', async () => {
      const prisma = makePrisma();
      const rows = [5, 4, 3].map((v) => ({ version_no: v }));
      prisma.placement_result_versions.findMany.mockResolvedValue(rows);
      const c = build(prisma);
      await expect(
        c.history(ID, { limit: 2, before_version: 6 } as never, req()),
      ).resolves.toEqual({ items: rows.slice(0, 2), next_before_version: 4 });
      expect(prisma.placement_result_versions.findMany).toHaveBeenCalledWith({
        where: { ...rowWhere, version_no: { lt: 6 } },
        orderBy: { version_no: 'desc' },
        take: 3,
      });
      expect(
        prisma.industry_attachments.findFirst.mock.calls[0][0].where,
      ).toMatchObject({ id: ID, tenant_id: 't1' });

      prisma.placement_result_versions.findMany.mockResolvedValue([]);
      await expect(
        c.history(ID, { limit: 500 } as never, req()),
      ).resolves.toEqual({ items: [], next_before_version: null });
      expect(
        prisma.placement_result_versions.findMany.mock.calls[1][0],
      ).toEqual({
        where: rowWhere,
        orderBy: { version_no: 'desc' },
        take: 101,
      });
    });

    it('defaults the page size to 25', async () => {
      const prisma = makePrisma();
      prisma.placement_result_versions.findMany.mockResolvedValue([]);
      await build(prisma).history(ID, {} as never, req());
      expect(
        prisma.placement_result_versions.findMany.mock.calls[0][0].take,
      ).toBe(26);
    });

    it('hides an out-of-scope placement as not found', async () => {
      const prisma = makePrisma();
      prisma.industry_attachments.findFirst.mockResolvedValue(null);
      await expect(build(prisma).projection(ID, req())).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.placement_result_versions.findFirst).not.toHaveBeenCalled();
    });

    it('explains the projection state for the scoped placement', async () => {
      const prisma = makePrisma();
      const c = build(prisma);
      prisma.placement_result_versions.findFirst.mockResolvedValue(null);
      await expect(c.projection(ID, req())).resolves.toEqual({
        state: 'none',
        result: null,
      });
      const latest = { id: 'v1', outcome_id: 'o1' };
      prisma.placement_result_versions.findFirst.mockResolvedValue(latest);
      prisma.placement_outcomes.findFirst.mockResolvedValue({ id: 'o1' });
      prisma.placement_result_appeals.findFirst.mockResolvedValue(null);
      await expect(c.projection(ID, req())).resolves.toEqual({
        state: 'published',
        result: latest,
      });
    });
  });
});
