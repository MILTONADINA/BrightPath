import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));
import {
  JOURNEY_MAX_PAGE,
  clampJourneyLimit,
  intentDigest,
  resolveJourneyScope,
} from './asj-context.helper';
import { AssetJourneyAcquisitionService } from './asj-acquisition.service';
import {
  ACQUISITION_STAGES,
  assertStageOrder,
  type AcquisitionStage,
} from './asj-acquisition.helper';
import { AssetJourneyHandoverService } from './asj-handover.service';
import { AssetJourneyTransitionsService } from './asj-transitions.service';
import { AssetJourneyMaintenanceService } from './asj-maintenance.service';
import { AssetJourneyDisposalService } from './asj-disposal.service';
import { AssetJourneyDisposalCorrectionsService } from './asj-disposal-corrections.service';
import { AssetJourneyAdvisoriesService } from './asj-advisories.service';
import { AssetJourneyReportsService } from './asj-reports.service';
import { AssetJourneyScanIntentsService } from './asj-scan-intents.service';
import { assertClassActivatedFor } from './asj-class-activation.helper';
import {
  SCAN_BATCH_MAX_ITEMS,
  assertScanBatchBounds,
} from './asj-scan-intents.helper';
import {
  ACTOR,
  ASSET,
  INTENT,
  OTHER_ACTOR,
  SCHOOL,
  SCOPE,
  TENANT,
  makeFakePrisma,
  writesTo,
} from './asj-test-fixtures.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';

const P = (p: ReturnType<typeof makeFakePrisma>) =>
  p as unknown as PrismaService;
const where = { tenant_id: TENANT, organization_id: SCHOOL };
const d = (v: string) => new Prisma.Decimal(v);
const written = (prisma: ReturnType<typeof makeFakePrisma>) =>
  JSON.stringify(
    Object.values(prisma).flatMap((m) =>
      typeof m === 'object'
        ? ['create', 'createMany', 'update', 'updateMany'].flatMap((k) =>
            ((m as Record<string, jest.Mock>)[k]?.mock.calls ?? []).map(
              (c: unknown[]) => c[0],
            ),
          )
        : [],
    ),
  );
const MIGRATION_PATH = join(
  __dirname,
  '../../../../supabase/migrations/20261110124424_58_asset_stock_journeys.sql',
);
// The canonical backend-only mount lacks supabase/; migration-text rows skip visibly there.
const itWhereRepoMounted = existsSync(MIGRATION_PATH) ? it : it.skip;
const migration = existsSync(MIGRATION_PATH)
  ? readFileSync(MIGRATION_PATH, 'utf8')
  : '';

beforeEach(() => (resolveJourneyScope as jest.Mock).mockResolvedValue(SCOPE));

describe('Feature 58 rows proved through the real services', () => {
  it('BP-BLUEPRINT-0757-001 FR-001: every stage needs its recorded predecessors and a commitment writes no payment or later stage', async () => {
    const recorded = new Set<AcquisitionStage>();
    for (const stage of ACQUISITION_STAGES.slice(1)) {
      // Missing the immediate predecessor is refused; with it the stage is allowed.
      expect(() => assertStageOrder(stage, recorded)).toThrow();
      recorded.add(ACQUISITION_STAGES[ACQUISITION_STAGES.indexOf(stage) - 1]);
      expect(() => assertStageOrder(stage, recorded)).not.toThrow();
    }
    const prisma = makeFakePrisma();
    prisma.purchase_requisitions.findFirst.mockResolvedValue({
      status: 'approved',
      requested_by: 'r',
      approved_by: 'ap',
    });
    const service = new AssetJourneyAcquisitionService(P(prisma));
    await service.recordCommitment(ACTOR, 'req-1', {
      organizationId: SCHOOL,
      intent_id: INTENT,
      lineRef: 'L1',
      orderRef: 'PO-1',
      quantity: '10',
      unit: 'box',
      amount: '1500.50',
      currency: 'kes',
    } as never);
    expect(prisma.purchase_commitments.create).toHaveBeenCalledTimes(1);
    expect(writesTo(prisma, 'asset_receipts')).toBe(0);
    expect(writesTo(prisma, 'assets')).toBe(0);
    expect(writesTo(prisma, 'purchase_orders')).toBe(0);
    expect(written(prisma)).not.toContain('payment');
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  describe('BP-BLUEPRINT-0757-001 FR-002 receipts', () => {
    const dto = (extra: object = {}) => ({
      organizationId: SCHOOL,
      intent_id: INTENT,
      commitmentId: 'c1',
      deliveryRef: 'DN-1',
      deliveredQuantity: '5',
      refusedQuantity: '2',
      refusalReason: 'DAMAGED',
      unit: 'box',
      receivedAt: '2026-11-10T08:00:00Z',
      ...extra,
    });
    const commitment = {
      id: 'c1',
      quantity: d('10'),
      unit: 'box',
      order_ref: 'PO-1',
    };

    it('BP-BLUEPRINT-0757-001 FR-002: records exact accepted and refused quantities with original references and never touches payment_status', async () => {
      const prisma = makeFakePrisma();
      prisma.purchase_commitments.findFirst.mockResolvedValue(commitment);
      prisma.asset_receipt_lines.aggregate.mockResolvedValue({
        _sum: { quantity: null },
      });
      const out: any = await new AssetJourneyAcquisitionService(
        P(prisma),
      ).recordReceipt(ACTOR, dto() as never);
      expect(out.replayed).toBe(false);
      expect(prisma.asset_receipts.create.mock.calls[0][0].data).toMatchObject({
        ...where,
        commitment_id: 'c1',
        delivery_ref: 'DN-1',
        order_ref: 'PO-1',
      });
      const lines = prisma.asset_receipt_lines.createMany.mock.calls[0][0].data;
      expect(
        lines.map((l: any) => [l.line_kind, l.quantity.toString(), l.unit]),
      ).toEqual([
        ['REFUSED', '2', 'box'],
        ['ACCEPTED', '3', 'box'],
      ]);
      expect(writesTo(prisma, 'purchase_orders')).toBe(0);
      expect(written(prisma)).not.toContain('payment_status');
    });

    it('BP-BLUEPRINT-0757-001 FR-002: a duplicate delivery note returns the same receipt and creates nothing; a changed quantity conflicts', async () => {
      const digest = intentDigest({ ...dto(), intent_id: undefined });
      const prisma = makeFakePrisma();
      prisma.asset_receipts.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 'r1', request_digest: digest })
        .mockResolvedValueOnce({ id: 'r1' });
      const service = new AssetJourneyAcquisitionService(P(prisma));
      const out: any = await service.recordReceipt(ACTOR, dto() as never);
      expect(out).toMatchObject({ replayed: true, receipt: { id: 'r1' } });
      expect(writesTo(prisma, 'asset_receipts')).toBe(0);
      expect(writesTo(prisma, 'asset_receipt_lines')).toBe(0);
      prisma.asset_receipts.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 'r1', request_digest: digest });
      await expect(
        service.recordReceipt(
          ACTOR,
          dto({ deliveredQuantity: '9', intent_id: 'other' }) as never,
        ),
      ).rejects.toMatchObject({ code: ErrorCode.ASSET_RECEIPT_CONFLICT });
      expect(writesTo(prisma, 'asset_receipts')).toBe(0);
    });
  });

  describe('BP-BLUEPRINT-0758-001 FR-003 assignment', () => {
    it('BP-BLUEPRINT-0758-001 FR-003: given the partial unique index (stubbed here as one insert winning, not a real DB race), every losing P2002 insert maps to STALE_CUSTODY (409)', async () => {
      const prisma = makeFakePrisma();
      prisma.assets.findFirst.mockResolvedValue({
        custody_version: 3,
        status: 'in_use',
      });
      prisma.maintenance_out_of_service.count.mockResolvedValue(0);
      let winners = 0;
      // The partial unique index (asserted below) lets one insert through.
      prisma.asset_reservations.create.mockImplementation(
        async ({ data }: any) => {
          if (winners++ > 0)
            throw Object.assign(new Error('unique'), { code: 'P2002' });
          return { id: 'res-1', ...data };
        },
      );
      const service = new AssetJourneyHandoverService(P(prisma));
      const results = await Promise.allSettled(
        Array.from({ length: 50 }, (_, i) =>
          service.reserve(ACTOR, ASSET, {
            organizationId: SCHOOL,
            intent_id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
            baseCustodyVersion: 3,
            recipientId: OTHER_ACTOR,
          } as never),
        ),
      );
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      for (const r of results.filter(
        (x) => x.status === 'rejected',
      ) as PromiseRejectedResult[]) {
        expect(r.reason).toMatchObject({ code: ErrorCode.ASSET_STALE_CUSTODY });
      }
      expect(prisma.assets.updateMany).not.toHaveBeenCalled();
    });

    itWhereRepoMounted(
      'BP-BLUEPRINT-0758-001 FR-003: the migration defines the partial unique index over active reservation states without assigned_to',
      () => {
        expect(migration).toMatch(
          /CREATE UNIQUE INDEX asset_reservations_single_active[\s\S]*?WHERE state IN \('RESERVED', ?'HANDED_OVER', ?'ACKNOWLEDGED'\)/,
        );
        expect(migration).not.toMatch(
          /asset_reservations_single_active[^;]*assigned_to/,
        );
      },
    );

    it('BP-BLUEPRINT-0758-001 FR-003: a stale base version is refused before any reservation and the reservation lookup is tenant/school/id scoped', async () => {
      const prisma = makeFakePrisma();
      prisma.assets.findFirst.mockResolvedValue({
        custody_version: 4,
        status: 'in_use',
      });
      prisma.maintenance_out_of_service.count.mockResolvedValue(0);
      await expect(
        new AssetJourneyHandoverService(P(prisma)).reserve(ACTOR, ASSET, {
          organizationId: SCHOOL,
          intent_id: INTENT,
          baseCustodyVersion: 3,
          recipientId: OTHER_ACTOR,
        } as never),
      ).rejects.toMatchObject({ code: ErrorCode.ASSET_STALE_CUSTODY });
      expect(prisma.asset_reservations.create).not.toHaveBeenCalled();
      expect(prisma.assets.findFirst.mock.calls[0][0].where).toEqual({
        ...where,
        id: ASSET,
      });
    });
  });

  describe('BP-BLUEPRINT-0758-001 FR-004 transitions and lost acknowledgement', () => {
    const reservation = { id: 'res', state: 'ACKNOWLEDGED', recipient_id: 'u' };
    const run = async (
      kind: string,
      base: number,
      state = 'ACKNOWLEDGED',
      extra: object = {},
    ) => {
      const prisma = makeFakePrisma();
      prisma.assets.findFirst.mockResolvedValue({
        custody_version: 5,
        assigned_to: 's',
      });
      prisma.asset_reservations.findFirst.mockResolvedValue({
        ...reservation,
        state,
      });
      const row: any = await new AssetJourneyTransitionsService(
        P(prisma),
      ).transition(ACTOR, ASSET, {
        organizationId: SCHOOL,
        intent_id: INTENT,
        kind,
        baseCustodyVersion: base,
        reason: 'why',
        ...extra,
      } as never);
      return { prisma, row };
    };

    it('BP-BLUEPRINT-0758-001 FR-004: revoke, loss, return and reassign each append an attributable APPLIED row; stale is CONFLICT and handed-over is PENDING with no custody change', async () => {
      for (const kind of ['REVOKE', 'LOST', 'RETURN']) {
        const { prisma, row } = await run(kind, 5);
        expect(row).toMatchObject({
          kind,
          outcome: 'APPLIED',
          actor_id: ACTOR,
          asset_id: ASSET,
          ...where,
        });
        expect(prisma.assets.updateMany.mock.calls[0][0].where).toMatchObject({
          ...where,
          id: ASSET,
          custody_version: 5,
        });
        expect(prisma.audit_logs.create).toHaveBeenCalled();
      }
      const lost = await run('LOST', 5);
      expect(lost.prisma.assets.updateMany.mock.calls[0][0].data).toMatchObject(
        { status: 'lost', assigned_to: null },
      );
      const re = await run('REASSIGN', 5, 'ACKNOWLEDGED', {
        toHolderId: 'new',
      });
      expect(re.row).toMatchObject({
        kind: 'REASSIGN',
        outcome: 'APPLIED',
        to_holder_id: 'new',
        from_holder_id: 'u',
      });
      const stale = await run('RETURN', 4);
      expect(stale.row.outcome).toBe('CONFLICT');
      expect(stale.prisma.assets.updateMany).not.toHaveBeenCalled();
      const pending = await run('REVOKE', 5, 'HANDED_OVER');
      expect(pending.row.outcome).toBe('PENDING');
      expect(pending.prisma.assets.updateMany).not.toHaveBeenCalled();
    });

    it('BP-BLUEPRINT-0758-001 FR-004: a lost acknowledgement replays the same handover id and allocates no second asset or reservation', async () => {
      const prisma = makeFakePrisma();
      prisma.asset_handovers.findFirst.mockResolvedValue({
        id: 'h1',
        reservation_id: 'res-1',
        handover_id: 'ho-1',
      });
      const out = await new AssetJourneyHandoverService(
        P(prisma),
      ).createHandover(ACTOR, {
        organizationId: SCHOOL,
        handoverId: 'ho-1',
        reservationId: 'res-1',
      } as never);
      expect(out).toMatchObject({ id: 'h1' });
      expect(prisma.asset_handovers.create).not.toHaveBeenCalled();
      expect(prisma.assets.updateMany).not.toHaveBeenCalled();
      expect(prisma.asset_reservations.updateMany).not.toHaveBeenCalled();
      await expect(
        new AssetJourneyHandoverService(P(prisma)).createHandover(ACTOR, {
          organizationId: SCHOOL,
          handoverId: 'ho-1',
          reservationId: 'res-OTHER',
        } as never),
      ).rejects.toMatchObject({ code: ErrorCode.ASSET_HANDOVER_CONFLICT });
      // acknowledging an already acknowledged handover returns the stored ack, not a second effect
      const ackPrisma = makeFakePrisma();
      ackPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
      ackPrisma.asset_handovers.findFirst.mockResolvedValue({
        id: 'h1',
        recipient_id: ACTOR,
        state: 'ACKNOWLEDGED',
        expires_at: new Date(Date.now() + 1e6),
      });
      ackPrisma.asset_handover_acks.findFirst.mockResolvedValue({
        id: 'ack-1',
      });
      await expect(
        new AssetJourneyHandoverService(P(ackPrisma)).acknowledge(
          ACTOR,
          'ho-1',
          { organizationId: SCHOOL, intent_id: INTENT } as never,
        ),
      ).resolves.toEqual({ id: 'ack-1' });
      expect(ackPrisma.assets.updateMany).not.toHaveBeenCalled();
    });
  });

  describe('BP-BLUEPRINT-0759-001 maintenance', () => {
    const svc = (p: ReturnType<typeof makeFakePrisma>) =>
      new AssetJourneyMaintenanceService(P(p));

    it('BP-BLUEPRINT-0759-001 FR-005: fault opens the out-of-service control, a work order captures parts, cost+currency and evidence, and issuing never returns the asset to service', async () => {
      const prisma = makeFakePrisma();
      prisma.assets.findFirst.mockResolvedValue({ id: ASSET });
      const fault: any = await svc(prisma).reportFault(ACTOR, {
        organizationId: SCHOOL,
        intent_id: INTENT,
        assetId: ASSET,
        risk: 'HIGH',
        description: 'sparks',
      } as never);
      expect(
        prisma.maintenance_out_of_service.create.mock.calls[0][0].data,
      ).toMatchObject({ ...where, asset_id: ASSET, state: 'ACTIVE' });
      expect(fault.outOfServiceId).toBeTruthy();
      const wo = makeFakePrisma();
      wo.maintenance_faults.findFirst.mockResolvedValue({
        id: 'f',
        asset_id: ASSET,
      });
      await svc(wo).issueWorkOrder(ACTOR, {
        organizationId: SCHOOL,
        intent_id: INTENT,
        faultId: 'f',
        performerId: 'p',
        parts: [{ name: 'fan', quantity: '2', unit: 'pc' }],
        costAmount: '12.50',
        costCurrency: 'KES',
        evidenceRef: 'ev-1',
      } as never);
      expect(
        wo.maintenance_work_orders.create.mock.calls[0][0].data,
      ).toMatchObject({
        cost_currency: 'KES',
        evidence_ref: 'ev-1',
        state: 'ISSUED',
        issued_by: ACTOR,
        ...where,
      });
      expect(
        wo.maintenance_work_orders.create.mock.calls[0][0].data.cost_amount.toString(),
      ).toBe('12.5');
      expect(writesTo(wo, 'maintenance_out_of_service')).toBe(0);
      expect(writesTo(wo, 'assets')).toBe(0);
      // missing evidence (a provider timeout leaves none) cannot issue the order
      await expect(
        svc(wo).issueWorkOrder(ACTOR, {
          organizationId: SCHOOL,
          intent_id: 'i2',
          faultId: 'f',
          performerId: 'p',
          parts: [],
          costAmount: '1',
          costCurrency: 'KES',
          evidenceRef: '',
        } as never),
      ).rejects.toMatchObject({ code: ErrorCode.ASSET_WORK_ORDER_INVALID });
    });

    it('BP-BLUEPRINT-0759-001 FR-006: without an approved independent safety inspection the asset stays out of service; a valid acceptance bumps both versions and keeps faults', async () => {
      const order = {
        id: 'wo',
        asset_id: ASSET,
        performer_id: 'performer',
        state: 'ISSUED',
      };
      const base = {
        organizationId: SCHOOL,
        intent_id: INTENT,
        safetyInspectionRef: 'insp-1',
        condition: 'good',
        baseCustodyVersion: 2,
      };
      const bad = makeFakePrisma();
      bad.maintenance_work_orders.findFirst.mockResolvedValue(order);
      for (const dto of [
        { ...base, inspectionOutcome: 'FAILED' },
        { ...base, inspectionOutcome: 'PASSED', safetyInspectionRef: '' },
      ]) {
        await expect(
          svc(bad).accept(ACTOR, 'wo', dto as never),
        ).rejects.toMatchObject({ code: ErrorCode.ASSET_ACCEPTANCE_MISSING });
      }
      const self = makeFakePrisma();
      self.maintenance_work_orders.findFirst.mockResolvedValue({
        ...order,
        performer_id: ACTOR,
      });
      await expect(
        svc(self).accept(ACTOR, 'wo', {
          ...base,
          inspectionOutcome: 'PASSED',
        } as never),
      ).rejects.toMatchObject({
        code: ErrorCode.ASSET_SEPARATION_OF_DUTIES,
      });
      for (const p of [bad, self]) {
        expect(writesTo(p, 'maintenance_out_of_service')).toBe(0);
        expect(writesTo(p, 'assets')).toBe(0);
        expect(writesTo(p, 'maintenance_acceptances')).toBe(0);
      }
      const ok = makeFakePrisma();
      ok.maintenance_work_orders.findFirst.mockResolvedValue(order);
      ok.assets.findFirst.mockResolvedValue({
        custody_version: 2,
        condition_version: 7,
      });
      await svc(ok).accept(ACTOR, 'wo', {
        ...base,
        inspectionOutcome: 'PASSED',
      } as never);
      expect(ok.assets.updateMany.mock.calls[0][0]).toMatchObject({
        where: { ...where, id: ASSET, custody_version: 2 },
        data: { custody_version: 3, condition_version: 8, condition: 'good' },
      });
      expect(
        ok.maintenance_acceptances.create.mock.calls[0][0].data,
      ).toMatchObject({
        custody_version: 3,
        condition_version: 8,
        inspector_id: ACTOR,
      });
      expect(writesTo(ok, 'maintenance_faults')).toBe(0);
    });
  });

  describe('BP-BLUEPRINT-0760-001 disposal', () => {
    const disposalSvc = (p: ReturnType<typeof makeFakePrisma>) =>
      new AssetJourneyDisposalService(P(p));
    const corrSvc = (p: ReturnType<typeof makeFakePrisma>) =>
      new AssetJourneyDisposalCorrectionsService(P(p));

    it('BP-BLUEPRINT-0760-001 FR-007: request needs all three reviews, approval needs a different principal, completion needs approval and evidence; refusals keep history', async () => {
      const prisma = makeFakePrisma();
      prisma.assets.findFirst.mockResolvedValue({
        custody_version: 3,
        status: 'in_use',
      });
      const req = {
        organizationId: SCHOOL,
        intent_id: INTENT,
        assetId: ASSET,
        method: 'SALE',
        reason: 'old',
        baseCustodyVersion: 3,
      };
      await expect(
        disposalSvc(prisma).request(ACTOR, {
          ...req,
          review: { valuation: true, data: true, safety: false },
        } as never),
      ).rejects.toMatchObject({
        code: ErrorCode.ASSET_DISPOSAL_REVIEW_MISSING,
      });
      expect(prisma.asset_disposals.create).not.toHaveBeenCalled();
      await disposalSvc(prisma).request(ACTOR, {
        ...req,
        review: { valuation: true, data: true, safety: true },
      } as never);
      expect(prisma.asset_disposals.create.mock.calls[0][0].data).toMatchObject(
        { state: 'REVIEWED', requested_by: ACTOR, ...where },
      );
      const sod = makeFakePrisma();
      sod.asset_disposals.findFirst.mockResolvedValue({
        id: 'd',
        requested_by: ACTOR,
        state: 'REVIEWED',
        version: 1,
      });
      await expect(
        disposalSvc(sod).approve(ACTOR, 'd', {
          organizationId: SCHOOL,
          intent_id: INTENT,
          decision: 'APPROVE',
        } as never),
      ).rejects.toMatchObject({ code: ErrorCode.ASSET_SEPARATION_OF_DUTIES });
      expect(writesTo(sod, 'asset_disposal_approvals')).toBe(0);
      const noApproval = makeFakePrisma();
      noApproval.asset_disposals.findFirst.mockResolvedValue({
        id: 'd',
        state: 'REVIEWED',
        method: 'SALE',
        asset_id: ASSET,
      });
      noApproval.assets.findFirst.mockResolvedValue({
        asset_category_id: 'cat',
      });
      await expect(
        disposalSvc(noApproval).complete(ACTOR, 'd', {
          organizationId: SCHOOL,
          intent_id: INTENT,
          evidenceKind: 'SALE',
          evidenceRef: 'r',
          accountingRef: 'a',
        } as never),
      ).rejects.toMatchObject({ code: ErrorCode.ASSET_TRANSITION_INVALID });
      expect(writesTo(noApproval, 'assets')).toBe(0);
      const wrongEvidence = makeFakePrisma();
      wrongEvidence.asset_disposals.findFirst.mockResolvedValue({
        id: 'd',
        state: 'APPROVED',
        method: 'SALE',
        asset_id: ASSET,
      });
      wrongEvidence.assets.findFirst.mockResolvedValue({
        asset_category_id: 'cat',
      });
      await expect(
        disposalSvc(wrongEvidence).complete(ACTOR, 'd', {
          organizationId: SCHOOL,
          intent_id: INTENT,
          evidenceKind: 'DESTRUCTION',
          evidenceRef: 'r',
          accountingRef: 'a',
        } as never),
      ).rejects.toMatchObject({
        code: ErrorCode.ASSET_DISPOSAL_PRECONDITION_FAILED,
      });
      expect(writesTo(wrongEvidence, 'assets')).toBe(0);
      const refuse = makeFakePrisma();
      refuse.asset_disposals.findFirst.mockResolvedValue({
        id: 'd',
        requested_by: OTHER_ACTOR,
        state: 'REVIEWED',
        version: 1,
      });
      await disposalSvc(refuse).approve(ACTOR, 'd', {
        organizationId: SCHOOL,
        intent_id: INTENT,
        decision: 'REFUSE',
      } as never);
      expect(
        refuse.asset_disposals.updateMany.mock.calls[0][0].data,
      ).toMatchObject({ state: 'REFUSED' });
      expect(writesTo(refuse, 'assets')).toBe(0);
      // append-only: the services never delete disposal rows, and the DB blocks leaving disposed
      expect(written(refuse)).not.toContain('"available"');
    });

    itWhereRepoMounted(
      'BP-BLUEPRINT-0760-001 FR-007: the migration blocks leaving the disposed status',
      () => {
        expect(migration).toMatch(
          /OLD\.status = 'disposed' AND NEW\.status IS DISTINCT FROM 'disposed'/,
        );
      },
    );

    it('BP-BLUEPRINT-0760-001 FR-008: reversal only for verified recoverable custody (correction appended first); destruction or sale stays disposed with a forward correction', async () => {
      const rec = makeFakePrisma();
      rec.asset_disposals.findFirst.mockResolvedValue({
        id: 'd',
        state: 'DISPOSED',
        method: 'TRANSFER',
        asset_id: ASSET,
        version: 2,
      });
      await corrSvc(rec).reverse(ACTOR, 'd', {
        organizationId: SCHOOL,
        intent_id: INTENT,
        custodyRecoverable: true,
        custodyVerificationRef: 'count-1',
        accountingRef: 'a',
        reason: 'wrong',
      } as never);
      expect(
        rec.asset_disposal_corrections.create.mock.invocationCallOrder[0],
      ).toBeLessThan(rec.assets.updateMany.mock.invocationCallOrder[0]);
      for (const method of ['DESTRUCTION', 'SALE']) {
        const irr = makeFakePrisma();
        irr.asset_disposals.findFirst.mockResolvedValue({
          id: 'd',
          state: 'DISPOSED',
          method,
          asset_id: ASSET,
        });
        await expect(
          corrSvc(irr).reverse(ACTOR, 'd', {
            organizationId: SCHOOL,
            intent_id: INTENT,
            custodyRecoverable: true,
            custodyVerificationRef: 'x',
            accountingRef: 'a',
            reason: 'm',
          } as never),
        ).rejects.toMatchObject({
          code: ErrorCode.ASSET_DISPOSAL_PRECONDITION_FAILED,
        });
        expect(writesTo(irr, 'assets')).toBe(0);
        const row: any = await corrSvc(irr).correct(ACTOR, 'd', {
          organizationId: SCHOOL,
          intent_id: INTENT,
          valueAmount: '5.00',
          valueCurrency: 'KES',
          accountingRef: 'a',
          reason: 'mis-valued',
        } as never);
        expect(row).toMatchObject({
          kind: 'FORWARD',
          disposal_id: 'd',
          value_currency: 'KES',
          ...where,
        });
        expect(writesTo(irr, 'assets')).toBe(0);
      }
    });
  });

  it('BP-BLUEPRINT-0761-001 FR-009: a threshold crossing writes only a scoped advisory keyed by source version; a rerun reconciles and no order, requisition or payment is written', async () => {
    const item = (qty: string) => ({
      id: 'item-1',
      organization_id: SCHOOL,
      current_quantity: d(qty),
      min_stock_level: d('5'),
      unit: 'box',
      updated_at: new Date('2026-11-01T00:00:00Z'),
    });
    const prisma = makeFakePrisma();
    prisma.$queryRaw.mockResolvedValue([
      item('3'),
      { ...item('9'), id: 'item-2' },
    ]);
    prisma.stock_advisories.createMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });
    const service = new AssetJourneyAdvisoriesService(P(prisma));
    expect(await service.evaluateThresholds(TENANT, SCHOOL)).toEqual({
      created: 1,
      nextCursor: null,
    });
    expect(await service.evaluateThresholds(TENANT, SCHOOL)).toEqual({
      created: 0,
      nextCursor: null,
    });
    const [first, second] = prisma.stock_advisories.createMany.mock.calls.map(
      (c) => c[0],
    );
    expect(first.data).toHaveLength(1);
    expect(first.data[0]).toMatchObject({
      ...where,
      item_id: 'item-1',
      unit: 'box',
    });
    expect(first.data[0].threshold.toString()).toBe('5');
    expect(first).toEqual(second);
    expect(first.skipDuplicates).toBe(true);
    for (const m of [
      'purchase_orders',
      'purchase_requisitions',
      'purchase_commitments',
      'asset_receipts',
    ] as const) {
      expect(writesTo(prisma, m)).toBe(0);
    }
    const query = prisma.$queryRaw.mock.calls[0][0];
    expect(query.sql).toMatch(
      /tenant_id = \?::uuid\s+AND organization_id = \?::uuid/,
    );
    expect(query.values.slice(0, 2)).toEqual([TENANT, SCHOOL]);
  });

  it('BP-BLUEPRINT-0762-001 FR-010: the register and valuation keep disposed and missing assets, report currencies separately and name missing source values', async () => {
    const row = (
      id: string,
      status: string,
      currency: string | null,
      price: string,
    ) => ({
      id,
      asset_code: id,
      asset_name: id,
      asset_category_id: 'c',
      status,
      condition: 'good',
      purchase_date: new Date('2025-01-01'),
      purchase_price: d(price),
      purchase_currency: currency,
      custody_version: 1,
      created_at: new Date('2025-01-01'),
    });
    const prisma = makeFakePrisma();
    prisma.assets.findMany.mockResolvedValue([
      row('a1', 'disposed', 'KES', '100'),
      row('a2', 'lost', null, '7'),
    ]);
    prisma.assets.count.mockResolvedValue(2);
    prisma.assets.groupBy.mockResolvedValue([
      {
        purchase_currency: 'KES',
        _count: { _all: 2 },
        _sum: { purchase_price: d('300') },
      },
      {
        purchase_currency: 'USD',
        _count: { _all: 1 },
        _sum: { purchase_price: d('5') },
      },
    ]);
    const service = new AssetJourneyReportsService(P(prisma));
    const reg = await service.register(ACTOR, {
      organizationId: SCHOOL,
    } as never);
    expect(prisma.assets.findMany.mock.calls[0][0].where).toMatchObject(where);
    expect(reg.data.map((r: any) => r.state)).toEqual(['DISPOSED', 'MISSING']);
    expect(reg.data[1].missing).toContain('purchase_currency');
    expect(reg.cohort.total).toBe(2);
    const val: any = await service.valuation(ACTOR, {
      organizationId: SCHOOL,
    } as never);
    expect(val.partitions.map((p: any) => p.currency)).toEqual(['KES', 'USD']);
    expect(val.partitions.map((p: any) => p.recordedCost)).toEqual([
      '300.0000',
      '5.0000',
    ]);
    expect(val.valuationStatus).toBe('POLICY_MISSING');
    expect(prisma.assets.groupBy.mock.calls[0][0].where).toMatchObject(where);
  });

  it('BP-BLUEPRINT-0763-001 FR-011: a class missing any operating input blocks the dependent operation and a scan is only an identity hint with no custody write', async () => {
    const full = {
      device_network: 'lan',
      part_lead_time_days: 5,
      maintenance_lead_time_days: 10,
      power_environment: 'grid',
      scanner_available: true,
      local_unit: 'pc',
      local_currency: 'KES',
      procurement_accounting_ref: 'p1',
      specialist_safety_ref: 's1',
    };
    for (const key of Object.keys(full)) {
      const input = {
        ...full,
        [key]: key === 'scanner_available' ? null : '',
      } as never;
      if (key === 'part_lead_time_days' || key === 'maintenance_lead_time_days')
        (input as any)[key] = null;
      expect(() => assertClassActivatedFor(input, 'disposal')).toThrow(
        expect.objectContaining({ code: ErrorCode.ASSET_CLASS_INPUTS_MISSING }),
      );
    }
    expect(() =>
      assertClassActivatedFor(full as never, 'disposal'),
    ).not.toThrow();
    const prisma = makeFakePrisma();
    prisma.assets.findMany.mockResolvedValue([
      {
        id: ASSET,
        custody_version: 3,
        status: 'in_use',
        barcode: 'BC-1',
        asset_category_id: 'cat',
      },
    ]);
    prisma.asset_class_activation_inputs.findFirst.mockResolvedValue(full);
    const out = await new AssetJourneyScanIntentsService(P(prisma)).ingest(
      ACTOR,
      {
        organizationId: SCHOOL,
        items: [
          {
            schemaVersion: 1,
            principalId: ACTOR,
            deviceId: 'dev',
            deviceSequence: 1,
            identityHint: 'BC-1',
            baseVersion: 3,
            quantity: '1',
            unit: 'pc',
            capturedAt: '2026-11-10T08:00:00Z',
          },
        ],
      } as never,
    );
    expect(out.results[0].result).toBe('APPLIED');
    expect(writesTo(prisma, 'assets')).toBe(0);
    expect(writesTo(prisma, 'asset_reservations')).toBe(0);
    expect(writesTo(prisma, 'asset_handovers')).toBe(0);
  });

  it('BP-BLUEPRINT-0764-001 FR-012 (partial; lot-expiry, restore and partial-receipt/negative-stock/unit-mixing/multi-currency not covered here): ambiguous-barcode, stale-version, disposed, unmatched, no-class-inputs and duplicate-scan cases resolve without changing ownership or stock, and the asset lookup is tenant/school scoped', async () => {
    const full = {
      device_network: 'lan',
      part_lead_time_days: 5,
      maintenance_lead_time_days: 10,
      power_environment: 'grid',
      scanner_available: true,
      local_unit: 'pc',
      local_currency: 'KES',
      procurement_accounting_ref: 'p1',
      specialist_safety_ref: 's1',
    };
    const item = {
      schemaVersion: 1,
      principalId: ACTOR,
      deviceId: 'dev',
      deviceSequence: 1,
      identityHint: 'BC-1',
      baseVersion: 3,
      quantity: '1',
      unit: 'pc',
      capturedAt: '2026-11-10T08:00:00Z',
    };
    const asset = {
      id: ASSET,
      custody_version: 3,
      status: 'in_use',
      barcode: 'BC-1',
      asset_category_id: 'cat',
    };
    const run = async (
      matches: object[],
      inputs: object | null,
      existing: object | null = null,
    ) => {
      const prisma = makeFakePrisma();
      prisma.assets.findMany.mockResolvedValue(matches);
      prisma.asset_class_activation_inputs.findFirst.mockResolvedValue(inputs);
      prisma.asset_scan_intents.findFirst.mockResolvedValue(existing);
      const out = await new AssetJourneyScanIntentsService(P(prisma)).ingest(
        ACTOR,
        { organizationId: SCHOOL, items: [item] } as never,
      );
      if (!existing)
        expect(prisma.assets.findMany.mock.calls[0][0].where).toMatchObject(
          where,
        );
      expect(writesTo(prisma, 'assets')).toBe(0);
      expect(writesTo(prisma, 'asset_reservations')).toBe(0);
      return out.results[0];
    };
    expect((await run([asset, { ...asset, id: 'b' }], full)).reason).toBe(
      'AMBIGUOUS_IDENTITY',
    );
    expect(await run([{ ...asset, custody_version: 4 }], full)).toMatchObject({
      result: 'STALE_CUSTODY',
      currentVersion: 4,
    });
    expect((await run([{ ...asset, status: 'disposed' }], full)).reason).toBe(
      'DISPOSED',
    );
    expect((await run([], full)).result).toBe('CONFLICT');
    // one class's activation never releases another: this asset's class has no inputs
    expect((await run([asset], null)).result).not.toBe('APPLIED');
    // duplicate offline scan
    expect(
      (await run([asset], full, { request_digest: intentDigest({ ...item }) }))
        .result,
    ).toBe('DUPLICATE');
    expect(
      (await run([asset], full, { request_digest: 'different' })).reason,
    ).toBe('SEQUENCE_REUSED');
  });

  it('BP-BLUEPRINT-0765-001 FR-013: replayed offline scans answer APPLIED, DUPLICATE, STALE_CUSTODY, CONFLICT or UNSUPPORTED_VERSION per item and never write ownership or stock', async () => {
    const full = {
      device_network: 'lan',
      part_lead_time_days: 5,
      maintenance_lead_time_days: 10,
      power_environment: 'grid',
      scanner_available: true,
      local_unit: 'pc',
      local_currency: 'KES',
      procurement_accounting_ref: 'p1',
      specialist_safety_ref: 's1',
    };
    const mk = (seq: number, extra: object = {}) => ({
      schemaVersion: 1,
      principalId: ACTOR,
      deviceId: 'dev',
      deviceSequence: seq,
      identityHint: 'BC-1',
      baseVersion: 3,
      quantity: '1',
      unit: 'pc',
      capturedAt: '2026-11-10T08:00:00Z',
      ...extra,
    });
    const prisma = makeFakePrisma();
    prisma.asset_class_activation_inputs.findFirst.mockResolvedValue(full);
    prisma.assets.findMany.mockResolvedValue([
      {
        id: ASSET,
        custody_version: 3,
        status: 'in_use',
        barcode: 'BC-1',
        asset_category_id: 'cat',
      },
    ]);
    const batch = [
      mk(1),
      mk(2, { baseVersion: 2 }),
      mk(3, { schemaVersion: 9 }),
      mk(4, { principalId: OTHER_ACTOR }),
    ];
    const out = await new AssetJourneyScanIntentsService(P(prisma)).ingest(
      ACTOR,
      { organizationId: SCHOOL, items: batch } as never,
    );
    expect(out.results.map((r) => [r.deviceSequence, r.result])).toEqual([
      [1, 'APPLIED'],
      [2, 'STALE_CUSTODY'],
      [3, 'UNSUPPORTED_VERSION'],
      [4, 'CONFLICT'],
    ]);
    const recorded = prisma.asset_scan_results.create.mock.calls.map(
      (c) => c[0].data.result,
    );
    expect(recorded).toEqual(['APPLIED', 'STALE_CUSTODY']);
    expect(
      prisma.asset_scan_intents.create.mock.calls[0][0].data,
    ).toMatchObject({
      ...where,
      principal_id: ACTOR,
      device_id: 'dev',
      base_version: 3,
      unit: 'pc',
    });
    expect(writesTo(prisma, 'assets')).toBe(0);
    for (const m of [
      'purchase_orders',
      'asset_reservations',
      'asset_handovers',
    ] as const)
      expect(writesTo(prisma, m)).toBe(0);
    // replay of the same batch
    const replay = makeFakePrisma();
    replay.asset_scan_intents.findFirst.mockResolvedValue({
      request_digest: intentDigest({ ...mk(1) }),
    });
    const again = await new AssetJourneyScanIntentsService(P(replay)).ingest(
      ACTOR,
      { organizationId: SCHOOL, items: [mk(1)] } as never,
    );
    expect(again.results[0].result).toBe('DUPLICATE');
    expect(replay.asset_scan_intents.create).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0765-001 FR-014: the server contract bounds the batch, rejects secrets and tenant scope anywhere in the payload, and stores no credential column', () => {
    expect(() =>
      assertScanBatchBounds({ items: [] }, SCAN_BATCH_MAX_ITEMS + 1),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.ASSET_SCAN_BATCH_TOO_LARGE }),
    );
    expect(() =>
      assertScanBatchBounds({ items: [{ password: 'x' }] }, 1),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.ASSET_SCAN_PAYLOAD_FORBIDDEN }),
    );
    expect(() =>
      assertScanBatchBounds({ items: [{ nested: { tenant_id: 't' } }] }, 1),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.ASSET_SCAN_PAYLOAD_FORBIDDEN }),
    );
    expect(() =>
      assertScanBatchBounds({ items: [] }, SCAN_BATCH_MAX_ITEMS),
    ).not.toThrow();
  });

  itWhereRepoMounted(
    'BP-BLUEPRINT-0765-001 FR-014: the migration stores no credential column on asset_scan_intents',
    () => {
      const table =
        /CREATE TABLE[^;]*asset_scan_intents \(([\s\S]*?)\n\);/.exec(
          migration,
        )?.[1] ?? '';
      expect(table).toContain('device_sequence');
      expect(table).not.toMatch(/token|secret|password|credential/i);
    },
  );

  it('BP-BLUEPRINT-0757-001 BP-BLUEPRINT-0765-001 FR-015 (sampled: reserve and reportFault services): every findFirst/findMany/updateMany/count/groupBy where and create data predicates tenant and school leaf, the page cap is 100, and a reused intent is replay-safe', async () => {
    const prisma = makeFakePrisma();
    prisma.assets.findFirst.mockResolvedValue({
      id: ASSET,
      custody_version: 3,
      status: 'in_use',
    });
    prisma.maintenance_out_of_service.count.mockResolvedValue(0);
    await new AssetJourneyHandoverService(P(prisma)).reserve(ACTOR, ASSET, {
      organizationId: SCHOOL,
      intent_id: INTENT,
      baseCustodyVersion: 3,
      recipientId: OTHER_ACTOR,
    } as never);
    const mm = makeFakePrisma();
    mm.assets.findFirst.mockResolvedValue({ id: ASSET });
    await new AssetJourneyMaintenanceService(P(mm)).reportFault(ACTOR, {
      organizationId: SCHOOL,
      intent_id: INTENT,
      assetId: ASSET,
      risk: 'LOW',
      description: 'x',
    } as never);
    for (const p of [prisma, mm]) {
      for (const model of Object.keys(p).filter(
        (k) => !k.startsWith('$'),
      ) as Array<keyof typeof p>) {
        if (['audit_logs'].includes(model as string)) continue;
        const m = p[model] as unknown as Record<string, jest.Mock>;
        for (const op of [
          'findFirst',
          'findMany',
          'updateMany',
          'count',
          'groupBy',
        ]) {
          for (const call of m[op]?.mock?.calls ?? []) {
            expect(call[0].where).toMatchObject(where);
          }
        }
        for (const call of m.create?.mock?.calls ?? []) {
          expect(call[0].data).toMatchObject(where);
        }
      }
    }
    // pagination cap: no journey page may exceed 100 rows
    expect(JOURNEY_MAX_PAGE).toBe(100);
    expect(clampJourneyLimit(10_000)).toBe(100);
    expect(
      prisma.asset_reservations.create.mock.calls[0][0].data,
    ).toMatchObject(where);
    // the same intent with a different request is a conflict, never a second effect
    const dup = makeFakePrisma();
    dup.asset_reservations.findFirst.mockResolvedValue({
      request_digest: 'old',
    });
    await expect(
      new AssetJourneyHandoverService(P(dup)).reserve(ACTOR, ASSET, {
        organizationId: SCHOOL,
        intent_id: INTENT,
        baseCustodyVersion: 3,
        recipientId: OTHER_ACTOR,
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_INTENT_CONFLICT });
    expect(dup.asset_reservations.create).not.toHaveBeenCalled();
  });
});
