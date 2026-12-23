import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { AssetJourneyMaintenanceController } from './asj-maintenance.controller';
import { AssetJourneyMaintenanceService } from './asj-maintenance.service';
import {
  fakePrisma,
  modelRow,
  uuid,
  type FakeDelegate,
} from '../asset-response-shape.spec-helper';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual<object>('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));

import { resolveJourneyScope } from './asj-context.helper';

/** INV-CONTRACT-023: work-order issue and acceptance publish the rows their service writes or replays. */
const TENANT = uuid(1);
const SCHOOL = uuid(2);
const ACTOR = uuid(3);
const PERFORMER = uuid(4);
const ASSET = uuid(5);
const where = { tenant_id: TENANT, organization_id: SCHOOL };

const check = (handler: string, value: unknown) =>
  expect(
    routeResponseMismatches(AssetJourneyMaintenanceController, handler, value),
  ).toEqual([]);

type Row = Record<string, unknown>;
const ms = (value: unknown) =>
  value instanceof Date ? value.getTime() : value;

/** The where operators these services use: equality, lte, gt and OR. */
function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (key === 'OR') return (condition as Row[]).some((w) => matches(row, w));
    if (
      condition &&
      typeof condition === 'object' &&
      !(condition instanceof Date)
    ) {
      const ops = condition as Row;
      const value = ms(row[key]) as number;
      if ('lte' in ops && !(value <= (ms(ops.lte) as number))) return false;
      if ('gt' in ops && !(value > (ms(ops.gt) as number))) return false;
      return true;
    }
    return ms(row[key]) === ms(condition);
  });
}

/** Back one delegate by an in-memory table: create stores, findFirst queries (newest first). */
function rowTable(delegate: FakeDelegate, model: string, base: number): Row[] {
  const rows: Row[] = [];
  delegate.create.mockImplementation((args) => {
    const row = modelRow(model, {
      id: uuid(base + rows.length),
      ...((args?.data ?? {}) as Row),
    });
    rows.push(row);
    return Promise.resolve({ ...row });
  });
  delegate.findFirst.mockImplementation((args) => {
    const hits = rows
      .filter((row) => matches(row, (args?.where ?? {}) as Row))
      .sort(
        (a, b) => (ms(b.created_at) as number) - (ms(a.created_at) as number),
      );
    return Promise.resolve(hits[0] ? { ...hits[0] } : null);
  });
  return rows;
}

beforeEach(() => {
  jest.mocked(resolveJourneyScope).mockResolvedValue({
    tenantId: TENANT,
    organizationId: SCHOOL,
    actorId: ACTOR,
  });
});

describe('INV-CONTRACT-023 asset maintenance journey responses match their published DTOs', () => {
  it.each([
    ['the fault opens the out-of-service control', false],
    ['an active control already covers the asset', true],
  ])(
    'reportFault (%s): the intent replay rebuilds the first write and writes nothing',
    async (_l, covered) => {
      const prisma = fakePrisma();
      prisma.assets.findFirst.mockResolvedValue({ id: ASSET });
      const faults = rowTable(
        prisma.maintenance_faults,
        'maintenance_faults',
        100,
      );
      const controls = rowTable(
        prisma.maintenance_out_of_service,
        'maintenance_out_of_service',
        200,
      );
      rowTable(prisma.audit_logs, 'audit_logs', 250);
      // A control released before this fault was reported never covers it.
      controls.push(
        modelRow('maintenance_out_of_service', {
          ...where,
          id: uuid(19),
          asset_id: ASSET,
          fault_id: uuid(18),
          state: 'RELEASED',
          created_at: new Date('2026-05-01T08:00:00.000Z'),
          released_at: new Date('2026-05-20T08:00:00.000Z'),
        }),
      );
      if (covered) {
        controls.push(
          modelRow('maintenance_out_of_service', {
            ...where,
            id: uuid(20),
            asset_id: ASSET,
            fault_id: uuid(21),
            state: 'ACTIVE',
            created_at: new Date('2026-06-01T08:00:00.000Z'),
          }),
        );
      }
      const svc = new AssetJourneyMaintenanceService(prisma as never);
      const body = {
        organizationId: SCHOOL,
        intent_id: uuid(22),
        assetId: ASSET,
        risk: 'HIGH',
        description: 'Door hinge broken',
      };
      const first = await svc.reportFault(ACTOR, body);
      const replay = await svc.reportFault(ACTOR, body);

      expect(JSON.stringify(replay)).toBe(JSON.stringify(first));
      expect(first.outOfServiceId).toBe(
        covered
          ? uuid(20)
          : controls.find((c) => c.fault_id === first.fault.id)?.id,
      );
      expect(faults).toHaveLength(1);
      expect(controls).toHaveLength(2);
      expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
      check('reportFault', first);
      check('reportFault', replay);
    },
  );

  it('reportFault: a replay names the control the fault kept from its own audit row, never a neighbouring control by time (F-5)', async () => {
    const prisma = fakePrisma();
    prisma.assets.findFirst.mockResolvedValue({ id: ASSET });
    const faults = rowTable(
      prisma.maintenance_faults,
      'maintenance_faults',
      500,
    );
    const controls = rowTable(
      prisma.maintenance_out_of_service,
      'maintenance_out_of_service',
      600,
    );
    rowTable(prisma.audit_logs, 'audit_logs', 700);
    // A neighbouring control: opened before the fault, released after it.
    controls.push(
      modelRow('maintenance_out_of_service', {
        ...where,
        id: uuid(25),
        asset_id: ASSET,
        fault_id: uuid(26),
        state: 'RELEASED',
        created_at: new Date('2026-01-01T08:00:00.000Z'),
        released_at: new Date('2026-12-31T08:00:00.000Z'),
      }),
    );
    // The active control the fault keeps, committed by a transaction that
    // started after the fault's (its created_at is later than the fault's).
    controls.push(
      modelRow('maintenance_out_of_service', {
        ...where,
        id: uuid(27),
        asset_id: ASSET,
        fault_id: uuid(28),
        state: 'ACTIVE',
        created_at: new Date('2026-07-01T08:00:00.000Z'),
      }),
    );
    const svc = new AssetJourneyMaintenanceService(prisma as never);
    const body = {
      organizationId: SCHOOL,
      intent_id: uuid(29),
      assetId: ASSET,
      risk: 'HIGH',
      description: 'Door hinge broken',
    };
    const first = await svc.reportFault(ACTOR, body);
    expect(first.outOfServiceId).toBe(uuid(27));
    faults[0].created_at = new Date('2026-06-15T08:00:00.000Z');

    const replay = await svc.reportFault(ACTOR, body);
    expect(replay.outOfServiceId).toBe(uuid(27));
    expect(JSON.stringify({ ...replay, fault: null })).toBe(
      JSON.stringify({ ...first, fault: null }),
    );
    expect(controls).toHaveLength(2);
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('reportFault: the same intent and body from another actor is the reused-intent 409, never the first answer', async () => {
    const prisma = fakePrisma();
    prisma.assets.findFirst.mockResolvedValue({ id: ASSET });
    const faults = rowTable(
      prisma.maintenance_faults,
      'maintenance_faults',
      300,
    );
    const controls = rowTable(
      prisma.maintenance_out_of_service,
      'maintenance_out_of_service',
      400,
    );
    const svc = new AssetJourneyMaintenanceService(prisma as never);
    const body = {
      organizationId: SCHOOL,
      intent_id: uuid(23),
      assetId: ASSET,
      risk: 'HIGH',
      description: 'Door hinge broken',
    };
    const first = await svc.reportFault(ACTOR, body);
    const error = await svc.reportFault(uuid(24), body).then(
      () => null,
      (caught: unknown) => caught,
    );
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.ASSET_INTENT_CONFLICT,
    );
    expect((error as DomainException).getStatus()).toBe(409);
    expect(JSON.stringify(error)).not.toContain(first.fault.id);
    expect(faults).toHaveLength(1);
    expect(controls).toHaveLength(1);
    expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['with a resolution', { resolution: 'Hinge replaced' }],
    ['without a resolution', {}],
  ])('issue (%s): first write and replay', async (_l, extra) => {
    const prisma = fakePrisma();
    prisma.maintenance_faults.findFirst.mockResolvedValue(
      modelRow('maintenance_faults', {
        ...where,
        id: uuid(6),
        asset_id: ASSET,
      }),
    );
    prisma.assets.findFirst.mockResolvedValue({ asset_category_id: uuid(9) });
    prisma.profiles.findFirst.mockResolvedValue({ id: PERFORMER });
    prisma.asset_class_activation_inputs.findFirst.mockResolvedValue(
      modelRow('asset_class_activation_inputs', { ...where }),
    );
    const svc = new AssetJourneyMaintenanceService(prisma as never);
    const body = {
      organizationId: SCHOOL,
      intent_id: uuid(7),
      faultId: uuid(6),
      performerId: PERFORMER,
      parts: [{ name: 'Hinge', quantity: '2', unit: 'each' }],
      costAmount: '250.00',
      costCurrency: 'KES',
      evidenceRef: 'PHOTO-1',
      ...extra,
    };
    const first = await svc.issueWorkOrder(ACTOR, body);
    prisma.maintenance_work_orders.findFirst.mockResolvedValueOnce(first);
    const replay = await svc.issueWorkOrder(ACTOR, body);
    expect(replay).toEqual(first);
    check('issue', first);
    check('issue', replay);
  });

  it('accept: first acceptance and replay', async () => {
    const prisma = fakePrisma();
    prisma.maintenance_work_orders.findFirst.mockResolvedValue(
      modelRow('maintenance_work_orders', {
        ...where,
        id: uuid(8),
        asset_id: ASSET,
        performer_id: PERFORMER,
        parts: [],
        state: 'ISSUED',
      }),
    );
    prisma.assets.findFirst.mockResolvedValue({
      custody_version: 4,
      condition_version: 2,
    });
    const svc = new AssetJourneyMaintenanceService(prisma as never);
    const body = {
      organizationId: SCHOOL,
      intent_id: uuid(9),
      safetyInspectionRef: 'INSP-1',
      inspectionOutcome: 'PASSED' as const,
      condition: 'good',
      baseCustodyVersion: 4,
    };
    const first = await svc.accept(ACTOR, uuid(8), body);
    prisma.maintenance_acceptances.findFirst.mockResolvedValueOnce(first);
    const replay = await svc.accept(ACTOR, uuid(8), body);
    expect(replay).toEqual(first);
    check('accept', first);
    check('accept', replay);
  });
});
