import { requestFixture } from '../../test/request-fixture';
import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { FinanceProcurementController } from './finance-procurement.controller';
import { FinanceProcurementService } from './finance-procurement.service';
import { RequisitionPageQueryDto } from './dto/requisition-page-query.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import * as asjCtx from '../assets/journeys/asj-context.helper';
import * as asjFx from '../assets/journeys/asj-test-fixtures.spec-helper';
import { AssetJourneyAcquisitionController } from '../assets/journeys/asj-acquisition.controller';
import { AssetJourneyAcquisitionService } from '../assets/journeys/asj-acquisition.service';
import { AssetJourneyAdvisoriesService } from '../assets/journeys/asj-advisories.service';
import { AssetJourneyClassActivationService } from '../assets/journeys/asj-class-activation.service';
import {
  AssetJourneyCommitmentDto,
  AssetJourneyReceiptDto,
} from '../assets/journeys/dto/asj-acquisition.dto';

const scope: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: ['org-1'],
};
const req = {
  user: { sub: 'u-1' },
  organizationScope: scope,
} as unknown as RoleScopedRequest;

describe('FinanceProcurementController', () => {
  let controller: FinanceProcurementController;
  let svc: jest.Mocked<FinanceProcurementService>;

  beforeEach(async () => {
    svc = {
      stats: jest.fn().mockResolvedValue({}),
      listRequisitions: jest.fn().mockResolvedValue([]),
      createRequisition: jest.fn().mockResolvedValue({}),
      updateRequisitionStatus: jest.fn().mockResolvedValue({}),
      listOrders: jest.fn().mockResolvedValue([]),
      listSuppliers: jest.fn().mockResolvedValue([]),
    } as unknown as jest.Mocked<FinanceProcurementService>;
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FinanceProcurementController],
      providers: [{ provide: FinanceProcurementService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(FinanceProcurementController);
  });

  afterEach(() => jest.clearAllMocks());

  it('stats / orders / suppliers delegate with the sub', async () => {
    await controller.stats(req);
    expect(svc.stats).toHaveBeenCalledWith('u-1', scope);
    await controller.listOrders(req);
    expect(svc.listOrders).toHaveBeenCalledWith('u-1', scope);
    await controller.listSuppliers(req);
    expect(svc.listSuppliers).toHaveBeenCalledWith('u-1', scope);
  });

  it('listRequisitions forwards the bounded limit and cursor', async () => {
    await controller.listRequisitions(req, { limit: 50 });
    expect(svc.listRequisitions).toHaveBeenCalledWith(
      'u-1',
      50,
      scope,
      undefined,
    );
    await controller.listRequisitions(req, { limit: 5, after: 'cursor-1' });
    expect(svc.listRequisitions).toHaveBeenCalledWith(
      'u-1',
      5,
      scope,
      'cursor-1',
    );
    await controller.listRequisitions(req, {});
    expect(svc.listRequisitions).toHaveBeenLastCalledWith(
      'u-1',
      20,
      scope,
      undefined,
    );
  });

  it('rejects a non-numeric or unbounded requisition page size', () => {
    for (const limit of ['x', 0, 101, 9999]) {
      const dto = plainToInstance(RequisitionPageQueryDto, { limit });
      expect(validateSync(dto).length).toBeGreaterThan(0);
    }
    expect(
      validateSync(plainToInstance(RequisitionPageQueryDto, { limit: 100 }))
        .length,
    ).toBe(0);
  });

  it('create / update requisition delegate', async () => {
    const dto = {
      title: 't',
      category: 'c',
      estimated_cost: '1.00',
      priority: 'low',
    };
    await controller.createRequisition(req, dto);
    expect(svc.createRequisition).toHaveBeenCalledWith('u-1', dto, scope);
    await controller.updateRequisition(req, 'r-1', { status: 'approved' });
    expect(svc.updateRequisitionStatus).toHaveBeenCalledWith(
      'u-1',
      'r-1',
      { status: 'approved' },
      scope,
    );
  });

  it('refuses with 401 when the JWT has no sub', async () => {
    await expect(async () =>
      controller.stats(
        requestFixture({
          user: {},
          organizationScope: scope,
        }),
      ),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(svc.stats).not.toHaveBeenCalled();
  });
});

describe('BP-BLUEPRINT-0757-001', () => {
  type Row = Record<string, any>;
  const COMMITMENT_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const REQUISITION_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
  /** Real controller -> real service over a stateful journey fake. */
  function journey() {
    const prisma = asjFx.makeFakePrisma();
    const commitments: Row[] = [];
    const receipts: Row[] = [];
    const lines: Row[] = [];
    prisma.purchase_requisitions.findFirst.mockResolvedValue({
      status: 'approved',
      requested_by: asjFx.OTHER_ACTOR,
      approved_by: 'approver-1',
    });
    prisma.purchase_commitments.create.mockImplementation(
      async ({ data }: { data: Row }) => {
        const row = { id: COMMITMENT_ID, ...data };
        commitments.push(row);
        return row;
      },
    );
    prisma.purchase_commitments.findFirst.mockImplementation(
      async ({ where }: { where: Row }) =>
        commitments.find(
          (c) =>
            (where.id ? c.id === where.id : c.intent_id === where.intent_id) &&
            c.tenant_id === where.tenant_id &&
            c.organization_id === where.organization_id,
        ) ?? null,
    );
    prisma.asset_receipts.findFirst.mockImplementation(
      async ({ where }: { where: Row }) =>
        receipts.find((r) =>
          where.intent_id
            ? r.intent_id === where.intent_id
            : r.commitment_id === where.commitment_id &&
              r.delivery_ref === where.delivery_ref,
        ) ?? null,
    );
    prisma.asset_receipts.findMany.mockImplementation(
      async ({ where }: { where: Row }) =>
        receipts.filter((r) => r.commitment_id === where.commitment_id),
    );
    prisma.asset_receipts.create.mockImplementation(
      async ({ data }: { data: Row }) => {
        const row = { id: `receipt-${receipts.length + 1}`, ...data };
        receipts.push(row);
        return row;
      },
    );
    prisma.asset_receipt_lines.createMany.mockImplementation(
      async ({ data }: { data: Row[] }) => {
        lines.push(...data);
        return { count: data.length };
      },
    );
    prisma.asset_receipt_lines.findMany.mockImplementation(
      async ({ where }: { where: Row }) =>
        lines.filter((l) => l.receipt_id === where.receipt_id),
    );
    prisma.asset_receipt_lines.aggregate.mockImplementation(
      async ({ where }: { where: Row }) => ({
        _sum: {
          quantity: lines
            .filter(
              (l) =>
                l.line_kind === where.line_kind &&
                (where.receipt_id.in as string[]).includes(l.receipt_id),
            )
            .reduce((a, l) => a.plus(l.quantity), new Prisma.Decimal(0)),
        },
      }),
    );
    const db = prisma as unknown as PrismaService;
    const controller = new AssetJourneyAcquisitionController(
      new AssetJourneyAcquisitionService(db),
      new AssetJourneyAdvisoriesService(db),
      new AssetJourneyClassActivationService(db),
    );
    return { prisma, controller, commitments, receipts, lines };
  }
  const pipe = new BrightPathValidationPipe();
  const body = <T>(metatype: new () => T, value: object): Promise<T> =>
    pipe.transform(value, { type: 'body', metatype, data: '' }) as Promise<T>;
  const req = { user: { sub: asjFx.ACTOR } };
  const kinds = (rows: Row[]) =>
    rows.map((l) => [l.line_kind, l.quantity.toString(), l.reason ?? null]);
  let scopeSpy: jest.SpyInstance;
  beforeEach(() => {
    scopeSpy = jest
      .spyOn(asjCtx, 'resolveJourneyScope')
      .mockResolvedValue(asjFx.SCOPE);
  });
  afterEach(() => scopeSpy.mockRestore());

  it('BP-BLUEPRINT-0757-AC-001: Partial or duplicate delivery is recorded without implying payment', async () => {
    const { prisma, controller, commitments, receipts } = journey();
    // Commitment stage: an exact 20-unit commitment on an approved requisition.
    const commitment = await controller.commit(
      REQUISITION_ID,
      await body(AssetJourneyCommitmentDto, {
        organizationId: asjFx.SCHOOL,
        intent_id: asjFx.INTENT,
        lineRef: 'L1',
        orderRef: 'PO-20',
        quantity: '20',
        unit: 'box',
        amount: '400.00',
        currency: 'KES',
      }),
      req,
    );
    expect(commitment).toMatchObject({
      id: COMMITMENT_ID,
      quantity: new Prisma.Decimal('20'),
      approved_by: 'approver-1',
    });
    // The DTO has no payment field: a payment flag on a receipt is rejected.
    const delivery = (intent: string, ref: string, qty: string) => ({
      organizationId: asjFx.SCHOOL,
      intent_id: intent,
      commitmentId: COMMITMENT_ID,
      deliveryRef: ref,
      deliveredQuantity: qty,
      unit: 'box',
      receivedAt: '2026-11-10T08:00:00Z',
    });
    await expect(
      body(AssetJourneyReceiptDto, {
        ...delivery(asjFx.INTENT_2, 'DN-1', '12'),
        payment_status: 'paid',
      }),
    ).rejects.toBeDefined();

    const first = await controller.receive(
      await body(
        AssetJourneyReceiptDto,
        delivery(asjFx.INTENT_2, 'DN-1', '12'),
      ),
      req,
    );
    expect(first.replayed).toBe(false);
    expect(first.receipt).toMatchObject({
      delivery_ref: 'DN-1',
      order_ref: 'PO-20',
    });
    expect(kinds(first.lines)).toEqual([['ACCEPTED', '12', null]]);

    const duplicate = await controller.receive(
      await body(
        AssetJourneyReceiptDto,
        delivery('99999999-9999-4999-8999-999999999991', 'DN-1', '12'),
      ),
      req,
    );
    expect(duplicate).toMatchObject({
      replayed: true,
      receipt: { id: first.receipt.id },
    });

    const excess = await controller.receive(
      await body(
        AssetJourneyReceiptDto,
        delivery('99999999-9999-4999-8999-999999999992', 'DN-2', '10'),
      ),
      req,
    );
    expect(kinds(excess.lines)).toEqual([
      ['ACCEPTED', '8', null],
      ['REFUSED', '2', 'EXCESS_OVER_COMMITMENT'],
    ]);
    expect(excess.receipt).toMatchObject({ delivery_ref: 'DN-2' });
    expect(receipts).toHaveLength(2);

    // The commitment row is the one written; it is never updated afterwards.
    expect(commitments).toHaveLength(1);
    expect(prisma.purchase_commitments.update).not.toHaveBeenCalled();
    expect(prisma.purchase_commitments.updateMany).not.toHaveBeenCalled();
    // No payment, settlement, identity, custody or assignment stage is touched.
    expect(asjFx.writesTo(prisma, 'purchase_orders')).toBe(0);
    expect(prisma.purchase_orders.findFirst).not.toHaveBeenCalled();
    expect(asjFx.writesTo(prisma, 'purchase_requisitions')).toBe(0);
    for (const model of [
      'assets',
      'asset_reservations',
      'asset_handovers',
    ] as const) {
      expect(asjFx.writesTo(prisma, model)).toBe(0);
    }
  });
});
