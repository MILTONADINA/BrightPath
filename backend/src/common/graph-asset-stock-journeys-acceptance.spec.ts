import { ValidationPipe } from '@nestjs/common';
import { asPrisma } from './testing/in-memory-where';
import { Prisma } from '@prisma/client';
import { ErrorCode } from './errors/error-codes';

// OWNER-GRANT-001 is undecided, so production grants no journey capability.
// The acceptance world grants every stage capability except identity view to
// the store_keeper role so the real tenant/leaf scope resolution still runs.
jest.mock('./capabilities/asset-stock-journeys.capabilities', () => {
  const actual = jest.requireActual(
    './capabilities/asset-stock-journeys.capabilities',
  );
  const grants: Record<string, string[]> = {};
  for (const cap of actual.ASSET_JOURNEY_CAPABILITIES as string[]) {
    if (cap !== 'asset.report.identity.view') grants[cap] = ['store_keeper'];
  }
  return { ...actual, ASSET_JOURNEY_CAPABILITY_GRANTS: Object.freeze(grants) };
});

import { AssetJourneyAcquisitionService } from '../assets/journeys/asj-acquisition.service';
import { AssetJourneyHandoverService } from '../assets/journeys/asj-handover.service';
import { AssetJourneyTransitionsService } from '../assets/journeys/asj-transitions.service';
import { AssetJourneyMaintenanceService } from '../assets/journeys/asj-maintenance.service';
import { AssetJourneyDisposalService } from '../assets/journeys/asj-disposal.service';
import { AssetJourneyDisposalCorrectionsService } from '../assets/journeys/asj-disposal-corrections.service';
import { AssetJourneyAdvisoriesService } from '../assets/journeys/asj-advisories.service';
import { AssetJourneyAdvisoriesJob } from '../assets/journeys/asj-advisories.job';
import { AssetJourneyReportsService } from '../assets/journeys/asj-reports.service';
import { AssetJourneyClassActivationService } from '../assets/journeys/asj-class-activation.service';
import { AssetJourneyScanIntentsService } from '../assets/journeys/asj-scan-intents.service';
import { CLASS_ACTIVATION_INPUTS } from '../assets/journeys/asj-class-activation.helper';
import {
  AssetJourneyCommitmentDto,
  AssetJourneyReceiptDto,
} from '../assets/journeys/dto/asj-acquisition.dto';
import {
  AssetJourneyAcknowledgementDto,
  AssetJourneyHandoverDto,
  AssetJourneyReservationDto,
  AssetJourneyTransitionDto,
} from '../assets/journeys/dto/asj-custody.dto';
import {
  AssetJourneyAcceptanceDto,
  AssetJourneyFaultDto,
  AssetJourneyWorkOrderDto,
} from '../assets/journeys/dto/asj-maintenance.dto';
import {
  AssetJourneyDisposalApprovalDto,
  AssetJourneyDisposalCorrectionDto,
  AssetJourneyDisposalEvidenceDto,
  AssetJourneyDisposalRequestDto,
  AssetJourneyDisposalReversalDto,
} from '../assets/journeys/dto/asj-disposal.dto';
import {
  AssetJourneyClassActivationDto,
  AssetJourneyReportQueryDto,
} from '../assets/journeys/dto/asj-reports.dto';
import { AssetJourneyScanBatchDto } from '../assets/journeys/dto/asj-scan.dto';

/** Narrows a row the journey step must have returned; fails the case if absent. */
function present<T>(row: T | null): T {
  if (row === null) throw new Error('the journey step returned no row');
  return row;
}

/* ------------------------------------------------------------------ fake */

type Row = Record<string, any>;
type Where = Record<string, any>;

const uuid = (prefix: string, n: number) =>
  `${prefix}-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** Unique keys and partial unique indexes of 20261110124424_58_asset_stock_journeys.sql. */
const ACTIVE = ['RESERVED', 'HANDED_OVER', 'ACKNOWLEDGED'];
const UNIQUE: Record<
  string,
  Array<{ cols: string[]; when?: (r: Row) => boolean }>
> = {
  purchase_commitments: [{ cols: ['tenant_id', 'intent_id'] }],
  asset_receipts: [
    { cols: ['tenant_id', 'intent_id'] },
    { cols: ['tenant_id', 'commitment_id', 'delivery_ref'] },
  ],
  asset_reservations: [
    { cols: ['tenant_id', 'intent_id'] },
    { cols: ['asset_id'], when: (r) => ACTIVE.includes(r.state) },
  ],
  asset_handovers: [
    { cols: ['tenant_id', 'handover_id'] },
    { cols: ['tenant_id', 'reservation_id'] },
  ],
  asset_handover_acks: [{ cols: ['tenant_id', 'handover_id'] }],
  maintenance_out_of_service: [
    { cols: ['asset_id'], when: (r) => r.state === 'ACTIVE' },
  ],
  maintenance_acceptances: [{ cols: ['tenant_id', 'work_order_id'] }],
  asset_disposal_evidence: [{ cols: ['tenant_id', 'disposal_id'] }],
  stock_advisories: [{ cols: ['tenant_id', 'item_id', 'source_version'] }],
  asset_scan_intents: [{ cols: ['tenant_id', 'device_id', 'device_sequence'] }],
};
/** asset_journey_append_only() triggers. */
const APPEND_ONLY = new Set([
  'asset_assignment_transitions',
  'asset_disposal_approvals',
  'asset_disposal_corrections',
  'asset_disposal_evidence',
  'asset_handover_acks',
  'asset_receipt_lines',
  'asset_scan_results',
  'maintenance_acceptances',
  'maintenance_faults',
]);
const DEFAULTS: Record<string, Row> = {
  purchase_commitments: { version: 1 },
  asset_reservations: { state_version: 1 },
  maintenance_work_orders: { version: 1 },
  asset_disposals: { version: 1 },
};

const norm = (v: unknown) =>
  Prisma.Decimal.isDecimal(v)
    ? (v as Prisma.Decimal).toString()
    : v instanceof Date
      ? v.getTime()
      : typeof v === 'bigint'
        ? v.toString()
        : v;

function order(a: unknown, b: unknown): number {
  if (a === null || a === undefined || b === null || b === undefined) {
    return a === b ? 0 : a === null || a === undefined ? -1 : 1;
  }
  if (a instanceof Date || b instanceof Date) {
    return new Date(a as Date).getTime() - new Date(b as Date).getTime();
  }
  if (
    Prisma.Decimal.isDecimal(a) ||
    typeof a === 'number' ||
    typeof a === 'bigint'
  ) {
    return new Prisma.Decimal(String(a)).cmp(new Prisma.Decimal(String(b)));
  }
  return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
}

const isOps = (c: unknown) =>
  c !== null &&
  typeof c === 'object' &&
  !(c instanceof Date) &&
  !Prisma.Decimal.isDecimal(c) &&
  !Array.isArray(c);

function fieldMatches(value: unknown, cond: unknown): boolean {
  if (!isOps(cond)) return norm(value) === norm(cond);
  const c = cond as Row;
  if ('path' in c) {
    const v = (value as Row | null)?.[c.path[0]];
    return norm(v) === norm(c.equals);
  }
  return Object.entries(c).every(([op, arg]) => {
    switch (op) {
      case 'in':
        return (arg as unknown[]).some((x) => norm(x) === norm(value));
      case 'notIn':
        return !(arg as unknown[]).some((x) => norm(x) === norm(value));
      case 'not':
        return !fieldMatches(value, arg);
      case 'equals':
        return norm(value) === norm(arg);
      case 'lt':
        return value != null && order(value, arg) < 0;
      case 'lte':
        return value != null && order(value, arg) <= 0;
      case 'gt':
        return value != null && order(value, arg) > 0;
      case 'gte':
        return value != null && order(value, arg) >= 0;
      default:
        throw new Error(`fake: unsupported operator ${op}`);
    }
  });
}

function matches(row: Row, where: Where | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, cond]) => {
    if (cond === undefined) return true;
    if (key === 'OR') return (cond as Where[]).some((w) => matches(row, w));
    if (key === 'AND') return (cond as Where[]).every((w) => matches(row, w));
    if (key === 'NOT') return !matches(row, cond as Where);
    return fieldMatches(row[key], cond);
  });
}

function project(row: Row, select?: Row): Row {
  if (!select) return { ...row };
  const out: Row = {};
  for (const [k, on] of Object.entries(select)) if (on) out[k] = row[k];
  return out;
}

function sortRows(rows: Row[], orderBy?: Row | Row[]): Row[] {
  if (!orderBy) return rows;
  const keys = (Array.isArray(orderBy) ? orderBy : [orderBy]).flatMap((o) =>
    Object.entries(o),
  );
  return [...rows].sort((a, b) => {
    for (const [k, dir] of keys) {
      const c = order(a[k], b[k]);
      if (c !== 0) return dir === 'desc' ? -c : c;
    }
    return 0;
  });
}

interface World {
  tables: Record<string, Row[]>;
  calls: string[];
  seq: number;
}

function uniqueViolation(): Error {
  return Object.assign(new Error('Unique constraint failed'), {
    code: 'P2002',
  });
}

function checkUnique(world: World, table: string, row: Row) {
  for (const key of UNIQUE[table] ?? []) {
    if (key.when && !key.when(row)) continue;
    const clash = world.tables[table].some(
      (other) =>
        other !== row &&
        (!key.when || key.when(other)) &&
        key.cols.every((c) => norm(other[c]) === norm(row[c])),
    );
    if (clash) throw uniqueViolation();
  }
}

/** asset_disposed_is_terminal(): leave `disposed` only through a REVERSAL. */
function checkDisposedTerminal(world: World, before: Row, after: Row) {
  if (before.status !== 'disposed' || after.status === 'disposed') return;
  const ok = world.tables.asset_disposals.some(
    (d) =>
      d.asset_id === before.id &&
      d.tenant_id === before.tenant_id &&
      d.state === 'REVERSED' &&
      ['TRANSFER', 'DONATION'].includes(d.method) &&
      world.tables.asset_disposal_corrections.some(
        (c) => c.disposal_id === d.id && c.kind === 'REVERSAL',
      ),
  );
  if (!ok) {
    throw Object.assign(new Error('asset is disposed'), { code: 'P0001' });
  }
}

function model(world: World, table: string, undo: Array<() => void> | null) {
  const rows = () => (world.tables[table] ??= []);
  const log = (m: string) => world.calls.push(`${table}.${m}`);
  const insert = (data: Row) => {
    world.seq += 1;
    const now = new Date();
    const row: Row = {
      id: uuid('99999999', world.seq),
      created_at: now,
      updated_at: now,
      ...DEFAULTS[table],
      ...data,
    };
    rows().push(row);
    try {
      checkUnique(world, table, row);
    } catch (error) {
      rows().splice(rows().indexOf(row), 1);
      throw error;
    }
    undo?.push(() => {
      const i = rows().indexOf(row);
      if (i >= 0) rows().splice(i, 1);
    });
    return row;
  };
  return {
    findFirst: async (a: Row = {}) => {
      log('findFirst');
      const hit = sortRows(
        rows().filter((r) => matches(r, a.where)),
        a.orderBy,
      )[0];
      return hit ? project(hit, a.select) : null;
    },
    findUnique: async (a: Row = {}) => {
      log('findUnique');
      const hit = rows().find((r) => matches(r, a.where));
      return hit ? project(hit, a.select) : null;
    },
    findMany: async (a: Row = {}) => {
      log('findMany');
      const hits = sortRows(
        rows().filter((r) => matches(r, a.where)),
        a.orderBy,
      );
      return (a.take ? hits.slice(0, a.take) : hits).map((r) =>
        project(r, a.select),
      );
    },
    count: async (a: Row = {}) => {
      log('count');
      return rows().filter((r) => matches(r, a.where)).length;
    },
    aggregate: async (a: Row = {}) => {
      log('aggregate');
      const hits = rows().filter((r) => matches(r, a.where));
      const _sum: Row = {};
      for (const f of Object.keys(a._sum ?? {})) {
        _sum[f] = hits.length
          ? hits.reduce((s, r) => s.plus(r[f] ?? 0), new Prisma.Decimal(0))
          : null;
      }
      return { _sum };
    },
    groupBy: async (a: Row) => {
      log('groupBy');
      const groups = new Map<string, Row[]>();
      for (const r of rows().filter((x) => matches(x, a.where))) {
        const key = JSON.stringify(a.by.map((b: string) => r[b] ?? null));
        groups.set(key, [...(groups.get(key) ?? []), r]);
      }
      return [...groups.values()].map((g) => {
        const out: Row = {};
        for (const b of a.by) out[b] = g[0][b] ?? null;
        out._count = { _all: g.length };
        out._sum = {};
        for (const f of Object.keys(a._sum ?? {})) {
          const vals = g.map((r) => r[f]).filter((v) => v !== null);
          out._sum[f] = vals.length
            ? vals.reduce((s, v) => s.plus(v), new Prisma.Decimal(0))
            : null;
        }
        return out;
      });
    },
    create: async (a: Row) => {
      log('create');
      return { ...insert(a.data) };
    },
    createMany: async (a: Row) => {
      log('createMany');
      let count = 0;
      for (const data of a.data as Row[]) {
        try {
          insert(data);
          count += 1;
        } catch (error) {
          if (!a.skipDuplicates) throw error;
        }
      }
      return { count };
    },
    updateMany: async (a: Row) => {
      log('updateMany');
      if (APPEND_ONLY.has(table)) throw new Error(`${table} is append-only`);
      const hits = rows().filter((r) => matches(r, a.where));
      for (const row of hits) {
        const before = { ...row };
        for (const [k, v] of Object.entries(a.data as Row)) {
          if (v === undefined) continue;
          row[k] =
            isOps(v) && 'increment' in (v as Row)
              ? row[k] + (v as Row).increment
              : v;
        }
        try {
          if (table === 'assets') checkDisposedTerminal(world, before, row);
          checkUnique(world, table, row);
        } catch (error) {
          Object.assign(row, before);
          throw error;
        }
        undo?.push(() => Object.assign(row, before));
      }
      return { count: hits.length };
    },
  };
}

function makeDb(world: World, undo: Array<() => void> | null = null): any {
  // Any snake_case property is a table, created on first use.
  const db: Row = new Proxy({} as Row, {
    get(target, key) {
      if (
        typeof key === 'string' &&
        !(key in target) &&
        /^[a-z_]+$/.test(key)
      ) {
        if (key !== 'then') target[key] = model(world, key, undo);
      }
      return target[key as string];
    },
  });
  db.$transaction = async (cb: (tx: unknown) => Promise<unknown>) => {
    const log: Array<() => void> = [];
    try {
      return await cb(makeDb(world, log));
    } catch (error) {
      for (const step of log.reverse()) step();
      throw error;
    }
  };
  // Only the advisory job's store_items pass uses raw SQL: (tenant, school, after, after, limit).
  db.$queryRaw = async (sql: Prisma.Sql) => {
    const [tenantId, organizationId] = sql.values as string[];
    world.calls.push('store_items.$queryRaw');
    return world.tables.store_items.filter(
      (r) =>
        r.tenant_id === tenantId &&
        r.organization_id === organizationId &&
        r.is_active,
    );
  };
  return db;
}

/* ---------------------------------------------------------------- world */

const TENANT = uuid('10000000', 1);
const TENANT_2 = uuid('10000000', 2);
const SCHOOL_A = uuid('20000000', 1);
const SCHOOL_B = uuid('20000000', 2);
const SCHOOL_C = uuid('20000000', 3); // TENANT_2
const OFFICER = uuid('30000000', 1);
const APPROVER = uuid('30000000', 2);
const INSPECTOR = uuid('30000000', 3);
const PERFORMER = uuid('30000000', 4);
const RECIPIENT = uuid('30000000', 5);
const RECIPIENT_2 = uuid('30000000', 6);
const FOREIGN = uuid('30000000', 7);
const CAT = uuid('40000000', 1);
const CAT_UNACTIVATED = uuid('40000000', 2);

let intentSeq = 0;
const intent = () => uuid('50000000', ++intentSeq);

const fullActivation = {
  device_network: 'school wifi',
  part_lead_time_days: 14,
  maintenance_lead_time_days: 7,
  power_environment: 'grid with ups',
  scanner_available: true,
  local_unit: 'each',
  local_currency: 'KES',
  procurement_accounting_ref: 'PA-1',
  specialist_safety_ref: 'SAFE-1',
};

function asset(n: number, over: Row = {}): Row {
  return {
    id: uuid('60000000', n),
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    asset_code: `AS-${n}`,
    asset_name: `Asset ${n}`,
    asset_category_id: CAT,
    status: 'available',
    condition: 'good',
    custody_version: 7,
    condition_version: 1,
    barcode: `BC-${n}`,
    assigned_to: null,
    location: 'Store room',
    purchase_date: new Date('2026-01-10T00:00:00Z'),
    purchase_price: new Prisma.Decimal('1000'),
    purchase_currency: 'KES',
    created_at: new Date('2026-01-10T00:00:00Z'),
    ...over,
  };
}

function makeWorld(assets: Row[] = [], extra: Record<string, Row[]> = {}) {
  const role = (user: string, org: string, tenant = TENANT) => ({
    user_id: user,
    tenant_id: tenant,
    organization_id: org,
    role: 'store_keeper',
  });
  const world: World = {
    seq: 0,
    calls: [],
    tables: {
      profiles: [
        ...[
          OFFICER,
          APPROVER,
          INSPECTOR,
          PERFORMER,
          RECIPIENT,
          RECIPIENT_2,
        ].map((id) => ({ id, tenant_id: TENANT })),
        { id: FOREIGN, tenant_id: TENANT_2 },
      ],
      user_roles: [
        role(OFFICER, SCHOOL_A),
        role(APPROVER, SCHOOL_A),
        role(INSPECTOR, SCHOOL_A),
        role(PERFORMER, SCHOOL_A),
        role(FOREIGN, SCHOOL_C, TENANT_2),
      ],
      staff: [
        {
          id: uuid('70000000', 5),
          tenant_id: TENANT,
          organization_id: SCHOOL_A,
          user_id: RECIPIENT,
        },
        {
          id: uuid('70000000', 6),
          tenant_id: TENANT,
          organization_id: SCHOOL_A,
          user_id: RECIPIENT_2,
        },
      ],
      asset_categories: [
        { id: CAT, tenant_id: TENANT },
        { id: CAT_UNACTIVATED, tenant_id: TENANT },
      ],
      asset_class_activation_inputs: [
        {
          id: uuid('80000000', 1),
          tenant_id: TENANT,
          organization_id: SCHOOL_A,
          asset_category_id: CAT,
          version: 1,
          ...fullActivation,
        },
      ],
      assets,
      purchase_requisitions: [],
      purchase_orders: [],
      store_items: [],
      ...extra,
    },
  };
  const db = makeDb(world);
  const prisma = asPrisma(db);
  return {
    world,
    db,
    t: world.tables,
    acquisition: new AssetJourneyAcquisitionService(prisma),
    handover: new AssetJourneyHandoverService(prisma),
    transitions: new AssetJourneyTransitionsService(prisma),
    maintenance: new AssetJourneyMaintenanceService(prisma),
    disposal: new AssetJourneyDisposalService(prisma),
    corrections: new AssetJourneyDisposalCorrectionsService(prisma),
    advisories: new AssetJourneyAdvisoriesService(prisma),
    reports: new AssetJourneyReportsService(prisma),
    activation: new AssetJourneyClassActivationService(prisma),
    scans: new AssetJourneyScanIntentsService(prisma),
  };
}

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});
/** Every body goes through the production DTO validation first. */
const dto = <T>(metatype: new () => T, body: Row): Promise<T> =>
  pipe.transform(body, { type: 'body', metatype }) as Promise<T>;

const snapshot = (rows: Row[]) => rows.map((r) => ({ ...r }));
const audits = (t: Record<string, Row[]>) =>
  (t.audit_logs ?? []).map((a) => a.action);

/** Full disposal chain: request -> SoD approval -> method evidence -> DISPOSED. */
async function dispose(
  w: ReturnType<typeof makeWorld>,
  assetId: string,
  method: string,
  extra: Row = {},
) {
  const requested = present(
    await w.disposal.request(
      OFFICER,
      await dto(AssetJourneyDisposalRequestDto, {
        organizationId: SCHOOL_A,
        intent_id: intent(),
        assetId,
        method,
        reason: 'end of life',
        review: { valuation: true, data: true, safety: true },
        baseCustodyVersion: 7,
      }),
    ),
  );
  await w.disposal.approve(
    APPROVER,
    requested.id,
    await dto(AssetJourneyDisposalApprovalDto, {
      organizationId: SCHOOL_A,
      intent_id: intent(),
      decision: 'APPROVE',
    }),
  );
  await w.disposal.complete(
    OFFICER,
    requested.id,
    await dto(AssetJourneyDisposalEvidenceDto, {
      organizationId: SCHOOL_A,
      intent_id: intent(),
      evidenceKind: method,
      evidenceRef: `EV-${method}`,
      accountingRef: `JE-${method}`,
      ...extra,
    }),
  );
  return requested.id as string;
}

/* --------------------------------------------------------------- cases */

describe('graph asset-stock-journeys acceptance', () => {
  it('BP-BLUEPRINT-0757-AC-001: Partial or duplicate delivery is recorded without implying payment', async () => {
    const REQ = uuid('90000000', 1);
    const w = makeWorld([], {
      purchase_requisitions: [
        {
          id: REQ,
          tenant_id: TENANT,
          organization_id: SCHOOL_A,
          status: 'approved',
          requested_by: OFFICER,
          approved_by: APPROVER,
        },
      ],
      purchase_orders: [
        {
          id: uuid('90000000', 2),
          tenant_id: TENANT,
          organization_id: SCHOOL_A,
          requisition_id: REQ,
          payment_status: 'unpaid',
        },
      ],
    });
    const before = {
      requisitions: snapshot(w.t.purchase_requisitions),
      orders: snapshot(w.t.purchase_orders),
    };
    // Given an approved purchase commitment of 20 units.
    const commitment = present(
      await w.acquisition.recordCommitment(
        OFFICER,
        REQ,
        await dto(AssetJourneyCommitmentDto, {
          organizationId: SCHOOL_A,
          intent_id: intent(),
          lineRef: 'L1',
          orderRef: 'PO-1',
          quantity: '20',
          unit: 'box',
          amount: '2000.00',
          currency: 'KES',
        }),
      ),
    );
    const receive = async (deliveryRef: string, deliveredQuantity: string) =>
      w.acquisition.recordReceipt(
        OFFICER,
        await dto(AssetJourneyReceiptDto, {
          organizationId: SCHOOL_A,
          intent_id: intent(),
          commitmentId: commitment.id,
          deliveryRef,
          deliveredQuantity,
          unit: 'box',
          receivedAt: '2026-12-01T08:00:00Z',
        }),
      );
    // First delivery of 12 is inspected and recorded.
    const first = await receive('DN-1', '12');
    expect(first.replayed).toBe(false);
    expect(
      first.lines.map((l: Row) => [l.line_kind, l.quantity.toString()]),
    ).toEqual([['ACCEPTED', '12']]);
    // The same delivery note received again returns the same receipt.
    const duplicate = await receive('DN-1', '12');
    expect(duplicate).toMatchObject({
      replayed: true,
      receipt: { id: first.receipt.id },
    });
    // Same note with another quantity is a conflict naming the first receipt.
    await expect(receive('DN-1', '13')).rejects.toMatchObject({
      code: ErrorCode.ASSET_RECEIPT_CONFLICT,
      details: { firstReceiptId: first.receipt.id },
    });
    // A later delivery of 10 when only 8 remain: 8 accepted, 2 refused with a reason.
    const excess = await receive('DN-2', '10');
    expect(
      excess.lines.map((l: Row) => [
        l.line_kind,
        l.quantity.toString(),
        l.reason,
      ]),
    ).toEqual([
      ['ACCEPTED', '8', null],
      ['REFUSED', '2', 'EXCESS_OVER_COMMITMENT'],
    ]);
    // Exact units with original order and delivery references are retained.
    expect(w.t.asset_receipts).toHaveLength(2);
    expect(
      w.t.asset_receipts.map((r) => [r.order_ref, r.delivery_ref]),
    ).toEqual([
      ['PO-1', 'DN-1'],
      ['PO-1', 'DN-2'],
    ]);
    expect(w.t.asset_receipt_lines.every((l) => l.unit === 'box')).toBe(true);
    // The commitment itself is unchanged.
    expect(w.t.purchase_commitments).toHaveLength(1);
    expect(w.t.purchase_commitments[0]).toMatchObject({
      quantity: new Prisma.Decimal('20'),
      amount: new Prisma.Decimal('2000'),
      currency: 'KES',
      version: 1,
    });
    // Not settled payment, not complete acquisition: no order, payment, identity, custody or assignment write.
    expect(w.t.purchase_orders).toEqual(before.orders);
    expect(w.t.purchase_requisitions).toEqual(before.requisitions);
    expect(
      w.world.calls.filter((c) => c.startsWith('purchase_orders.')),
    ).toEqual([]);
    expect(w.t.assets).toEqual([]);
    expect(w.t.asset_reservations ?? []).toEqual([]);
    expect(audits(w.t)).toEqual([
      'acquisition.commitment.recorded',
      'asset.receipt.recorded',
      'asset.receipt.refused',
    ]);
  });

  it('BP-BLUEPRINT-0758-AC-001: Concurrent assignment and a lost acknowledgement allocate one asset', async () => {
    const X = asset(1);
    const Y = asset(2);
    const w = makeWorld([X, Y]);
    const reserveBody = async (recipientId: string, base: number) =>
      dto(AssetJourneyReservationDto, {
        organizationId: SCHOOL_A,
        intent_id: intent(),
        recipientId,
        baseCustodyVersion: base,
      });
    // Two staff assign the asset (base custody version 7) at the same moment.
    const raced = await Promise.allSettled([
      w.handover.reserve(OFFICER, X.id, await reserveBody(RECIPIENT, 7)),
      w.handover.reserve(APPROVER, X.id, await reserveBody(RECIPIENT, 7)),
    ]);
    const won = raced.filter((r) => r.status === 'fulfilled');
    const lost = raced.filter(
      (r) => r.status === 'rejected',
    ) as PromiseRejectedResult[];
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    expect(lost[0].reason).toMatchObject({
      code: ErrorCode.ASSET_STALE_CUSTODY,
    });
    expect(w.t.asset_reservations).toHaveLength(1);
    const reservation = (won[0] as PromiseFulfilledResult<Row>).value;
    // Handover; its response is lost and the same handover id is retried.
    const HANDOVER = uuid('a0000000', 1);
    const handoverBody = await dto(AssetJourneyHandoverDto, {
      organizationId: SCHOOL_A,
      handoverId: HANDOVER,
      reservationId: reservation.id,
    });
    const h1 = present(await w.handover.createHandover(OFFICER, handoverBody));
    const h2 = present(await w.handover.createHandover(OFFICER, handoverBody));
    expect(h2.id).toBe(h1.id);
    expect(w.t.asset_handovers).toHaveLength(1);
    // Only the named recipient acknowledges; the lost ack reconciles to the same handover.
    const ackBody = async () =>
      dto(AssetJourneyAcknowledgementDto, {
        organizationId: SCHOOL_A,
        intent_id: intent(),
      });
    await expect(
      w.handover.acknowledge(APPROVER, HANDOVER, await ackBody()),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_HANDOVER_NOT_RECIPIENT });
    const ack = present(
      await w.handover.acknowledge(RECIPIENT, HANDOVER, await ackBody()),
    );
    const replay = await w.handover.acknowledge(
      RECIPIENT,
      HANDOVER,
      await ackBody(),
    );
    expect(replay!.id).toBe(ack.id);
    expect(w.t.asset_handover_acks).toHaveLength(1);
    expect(w.t.assets[0]).toMatchObject({
      custody_version: 8,
      assigned_to: uuid('70000000', 5),
    });
    // Revocation, loss, return and reassignment append attributable rows.
    const transition = async (actor: string, body: Row) =>
      w.transitions.transition(
        actor,
        X.id,
        await dto(AssetJourneyTransitionDto, {
          organizationId: SCHOOL_A,
          intent_id: intent(),
          reason: 'journey',
          ...body,
        }),
      );
    const stale = present(
      await transition(OFFICER, {
        kind: 'RETURN',
        baseCustodyVersion: 7,
      }),
    );
    expect(stale.outcome).toBe('CONFLICT');
    expect(w.t.assets[0].custody_version).toBe(8);
    const reassigned = present(
      await transition(APPROVER, {
        kind: 'REASSIGN',
        baseCustodyVersion: 8,
        toHolderId: RECIPIENT_2,
      }),
    );
    expect(reassigned.outcome).toBe('APPLIED');
    const pending = present(
      await transition(OFFICER, {
        kind: 'REVOKE',
        baseCustodyVersion: 9,
      }),
    );
    expect(pending.outcome).toBe('PENDING');
    expect(w.t.assets[0].custody_version).toBe(9);
    const next = w.t.asset_reservations.find((r) => r.state === 'RESERVED')!;
    const HANDOVER_2 = uuid('a0000000', 2);
    await w.handover.createHandover(
      OFFICER,
      await dto(AssetJourneyHandoverDto, {
        organizationId: SCHOOL_A,
        handoverId: HANDOVER_2,
        reservationId: next.id,
      }),
    );
    await w.handover.acknowledge(RECIPIENT_2, HANDOVER_2, await ackBody());
    const loss = present(
      await transition(INSPECTOR, {
        kind: 'LOST',
        baseCustodyVersion: 10,
      }),
    );
    expect(loss.outcome).toBe('APPLIED');
    expect(
      w.t.asset_assignment_transitions.map((r) => [
        r.kind,
        r.outcome,
        r.actor_id,
      ]),
    ).toEqual([
      ['RETURN', 'CONFLICT', OFFICER],
      ['REASSIGN', 'APPLIED', APPROVER],
      ['REVOKE', 'PENDING', OFFICER],
      ['LOST', 'APPLIED', INSPECTOR],
    ]);
    expect(w.t.assets[0]).toMatchObject({
      status: 'lost',
      custody_version: 11,
      assigned_to: null,
    });
    // No second asset is allocated and no second reservation stays active.
    expect(w.t.assets[1]).toEqual(Y);
    expect(
      w.t.asset_reservations.filter((r) => ACTIVE.includes(r.state)),
    ).toEqual([]);
    expect(w.t.asset_reservations.every((r) => r.asset_id === X.id)).toBe(true);
  });

  it('BP-BLUEPRINT-0759-AC-001: A fault resolution without inspection keeps the asset out of service', async () => {
    const M = asset(3);
    const w = makeWorld([M]);
    const fault = async () =>
      w.maintenance.reportFault(
        OFFICER,
        await dto(AssetJourneyFaultDto, {
          organizationId: SCHOOL_A,
          intent_id: intent(),
          assetId: M.id,
          risk: 'HIGH',
          description: 'sparks from the power supply',
        }),
      );
    // A fault triaged out of service; a second report keeps the same control.
    const reported = await fault();
    const again = await fault();
    expect(again.outOfServiceId).toBe(reported.outOfServiceId);
    expect(w.t.maintenance_out_of_service).toHaveLength(1);
    // An authorized work order with parts, cost and evidence, and a resolution note.
    const order = present(
      await w.maintenance.issueWorkOrder(
        OFFICER,
        await dto(AssetJourneyWorkOrderDto, {
          organizationId: SCHOOL_A,
          intent_id: intent(),
          faultId: reported.fault.id,
          performerId: PERFORMER,
          parts: [{ name: 'power supply', quantity: '1', unit: 'each' }],
          costAmount: '150.00',
          costCurrency: 'USD',
          evidenceRef: 'EV-WO-1',
          resolution: 'replaced the power supply',
        }),
      ),
    );
    expect(order).toMatchObject({ state: 'ISSUED', cost_currency: 'USD' });
    const accept = async (actor: string, body: Row) =>
      w.maintenance.accept(
        actor,
        order.id,
        await dto(AssetJourneyAcceptanceDto, {
          organizationId: SCHOOL_A,
          intent_id: intent(),
          safetyInspectionRef: 'SI-1',
          inspectionOutcome: 'PASSED',
          condition: 'good',
          baseCustodyVersion: 7,
          ...body,
        }),
      );
    // Without an approved independent safety inspection the asset stays out of service.
    await expect(
      accept(INSPECTOR, { inspectionOutcome: 'FAILED' }),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_ACCEPTANCE_MISSING });
    await expect(accept(PERFORMER, {})).rejects.toMatchObject({
      code: ErrorCode.ASSET_SEPARATION_OF_DUTIES,
    });
    expect(w.t.maintenance_out_of_service[0].state).toBe('ACTIVE');
    expect(w.t.assets[0]).toMatchObject({
      custody_version: 7,
      condition_version: 1,
    });
    // While out of service no assignment can take the asset (no provider path returns it).
    await expect(
      w.handover.reserve(
        OFFICER,
        M.id,
        await dto(AssetJourneyReservationDto, {
          organizationId: SCHOOL_A,
          intent_id: intent(),
          recipientId: RECIPIENT,
          baseCustodyVersion: 7,
        }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_TRANSITION_INVALID });
    // A valid independent acceptance updates the exact condition and custody versions.
    const acceptance = present(
      await accept(INSPECTOR, { condition: 'repaired' }),
    );
    expect(acceptance).toMatchObject({
      custody_version: 8,
      condition_version: 2,
      inspector_id: INSPECTOR,
    });
    expect(w.t.assets[0]).toMatchObject({
      custody_version: 8,
      condition_version: 2,
      condition: 'repaired',
    });
    expect(w.t.maintenance_out_of_service[0]).toMatchObject({
      state: 'RELEASED',
      released_by_acceptance_id: acceptance.id,
    });
    expect(w.t.maintenance_work_orders[0].state).toBe('ACCEPTED');
    // Fault history is not erased.
    expect(w.t.maintenance_faults).toHaveLength(2);
    expect(w.t.maintenance_faults[0]).toMatchObject({
      id: reported.fault.id,
      risk: 'HIGH',
    });
  });

  it('BP-BLUEPRINT-0760-AC-001: A permitted disposal needs review, approval and evidence; refusals leave history', async () => {
    const D = asset(4);
    const R = asset(5);
    const w = makeWorld([D, R]);
    const requestBody = async (assetId: string, review: Row) =>
      dto(AssetJourneyDisposalRequestDto, {
        organizationId: SCHOOL_A,
        intent_id: intent(),
        assetId,
        method: 'DESTRUCTION',
        reason: 'beyond repair',
        review,
        baseCustodyVersion: 7,
      });
    // Review incomplete: denied, nothing recorded.
    await expect(
      w.disposal.request(
        OFFICER,
        await requestBody(D.id, { valuation: true, data: false, safety: true }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_DISPOSAL_REVIEW_MISSING });
    expect(w.t.asset_disposals ?? []).toEqual([]);
    const disposal = present(
      await w.disposal.request(
        OFFICER,
        await requestBody(D.id, { valuation: true, data: true, safety: true }),
      ),
    );
    const evidenceBody = async () =>
      dto(AssetJourneyDisposalEvidenceDto, {
        organizationId: SCHOOL_A,
        intent_id: intent(),
        evidenceKind: 'DESTRUCTION',
        evidenceRef: 'EV-DESTROY-1',
        accountingRef: 'JE-77',
      });
    // Missing approval denies the effect.
    await expect(
      w.disposal.complete(OFFICER, disposal.id, await evidenceBody()),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_TRANSITION_INVALID });
    const approval = async (actor: string, id: string, decision: string) =>
      w.disposal.approve(
        actor,
        id,
        await dto(AssetJourneyDisposalApprovalDto, {
          organizationId: SCHOOL_A,
          intent_id: intent(),
          decision,
        }),
      );
    await expect(
      approval(OFFICER, disposal.id, 'APPROVE'),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_SEPARATION_OF_DUTIES });
    expect(w.t.assets[0].status).toBe('available');
    // A refused disposal of another asset leaves its history.
    const refused = present(
      await w.disposal.request(
        OFFICER,
        await requestBody(R.id, { valuation: true, data: true, safety: true }),
      ),
    );
    await approval(APPROVER, refused.id, 'REFUSE');
    // Independent approval, then destruction evidence and accounting reconciliation.
    await approval(APPROVER, disposal.id, 'APPROVE');
    const evidence = await w.disposal.complete(
      OFFICER,
      disposal.id,
      await evidenceBody(),
    );
    expect(evidence).toMatchObject({
      evidence_kind: 'DESTRUCTION',
      evidence_ref: 'EV-DESTROY-1',
      accounting_ref: 'JE-77',
    });
    expect(
      w.t.asset_disposals.map((d) => [d.asset_id, d.state, d.requested_by]),
    ).toEqual([
      [D.id, 'DISPOSED', OFFICER],
      [R.id, 'REFUSED', OFFICER],
    ]);
    expect(
      w.t.asset_disposal_approvals.map((a) => [a.decision, a.approver_id]),
    ).toEqual([
      ['REFUSE', APPROVER],
      ['APPROVE', APPROVER],
    ]);
    expect(w.t.assets[0]).toMatchObject({
      status: 'disposed',
      custody_version: 8,
    });
    expect(w.t.assets[1]).toMatchObject({
      status: 'available',
      custody_version: 7,
    });
    expect(audits(w.t)).toEqual([
      'asset.disposal.requested',
      'asset.disposal.requested',
      'asset.disposal.approved',
      'asset.disposal.approved',
      'asset.disposal.completed',
    ]);
    // Destruction cannot be undone into available stock.
    await expect(
      w.corrections.reverse(
        APPROVER,
        disposal.id,
        await dto(AssetJourneyDisposalReversalDto, {
          organizationId: SCHOOL_A,
          intent_id: intent(),
          custodyRecoverable: true,
          custodyVerificationRef: 'CV-1',
          accountingRef: 'JE-78',
          reason: 'try to undo',
        }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ASSET_DISPOSAL_PRECONDITION_FAILED,
    });
    await expect(
      w.handover.reserve(
        OFFICER,
        D.id,
        await dto(AssetJourneyReservationDto, {
          organizationId: SCHOOL_A,
          intent_id: intent(),
          recipientId: RECIPIENT,
          baseCustodyVersion: 8,
        }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_TRANSITION_INVALID });
    expect(w.t.assets[0].status).toBe('disposed');
    expect(w.t.asset_disposal_corrections ?? []).toEqual([]);
  });

  it('BP-BLUEPRINT-0760-FRESH026-AC-001: A mistaken disposal is reversed only when custody is recoverable', async () => {
    const X = asset(6);
    const w = makeWorld([X]);
    // A transfer recorded by mistake; the asset is still in verified custody.
    const disposalId = await dispose(w, X.id, 'TRANSFER');
    expect(w.t.assets[0].status).toBe('disposed');
    const original = {
      disposal: { ...w.t.asset_disposals[0] },
      approvals: snapshot(w.t.asset_disposal_approvals),
      evidence: snapshot(w.t.asset_disposal_evidence),
    };
    const reversal = async (body: Row) =>
      w.corrections.reverse(
        APPROVER,
        disposalId,
        await dto(AssetJourneyDisposalReversalDto, {
          organizationId: SCHOOL_A,
          intent_id: intent(),
          accountingRef: 'JE-REV-1',
          reason: 'entered against the wrong asset',
          ...body,
        }),
      );
    // Not recoverable: refused and nothing appended.
    await expect(
      reversal({ custodyRecoverable: false, custodyVerificationRef: 'CV-1' }),
    ).rejects.toMatchObject({
      code: ErrorCode.ASSET_DISPOSAL_PRECONDITION_FAILED,
    });
    expect(w.t.asset_disposal_corrections ?? []).toEqual([]);
    // Recoverable: only the authorized reversal and accounting correction are appended.
    const row = await reversal({
      custodyRecoverable: true,
      custodyVerificationRef: 'CV-1',
    });
    expect(row).toMatchObject({
      kind: 'REVERSAL',
      accounting_ref: 'JE-REV-1',
      actor_id: APPROVER,
    });
    expect(w.t.asset_disposal_corrections).toHaveLength(1);
    expect(w.t.asset_disposals[0]).toMatchObject({
      state: 'REVERSED',
      version: original.disposal.version + 1,
    });
    expect(w.t.assets[0]).toMatchObject({
      status: 'in_use',
      custody_version: 9,
    });
    // Every original fact is preserved.
    const {
      state: _s,
      version: _v,
      updated_at: _u,
      ...facts
    } = original.disposal;
    expect(w.t.asset_disposals[0]).toMatchObject(facts);
    expect(w.t.asset_disposal_approvals).toEqual(original.approvals);
    expect(w.t.asset_disposal_evidence).toEqual(original.evidence);
    expect(audits(w.t).slice(-1)).toEqual(['asset.disposal.reversed']);
  });

  it('BP-BLUEPRINT-0760-FRESH026-AC-002: Irreversible disposals get forward corrections only', async () => {
    const S = asset(7);
    const w = makeWorld([S]);
    // Sold irreversibly with evidence; the recorded value was wrong.
    const disposalId = await dispose(w, S.id, 'SALE', {
      proceedsAmount: '300.00',
      proceedsCurrency: 'KES',
    });
    const evidence = snapshot(w.t.asset_disposal_evidence);
    const correction = await w.corrections.correct(
      APPROVER,
      disposalId,
      await dto(AssetJourneyDisposalCorrectionDto, {
        organizationId: SCHOOL_A,
        intent_id: intent(),
        classification: 'DONATION',
        valueAmount: '250.00',
        valueCurrency: 'KES',
        accountingRef: 'JE-FWD-1',
        reason: 'value and classification corrected',
      }),
    );
    expect(correction).toMatchObject({
      kind: 'FORWARD',
      classification: 'DONATION',
      value_amount: new Prisma.Decimal('250'),
      value_currency: 'KES',
      accounting_ref: 'JE-FWD-1',
      disposal_id: disposalId,
    });
    // A reversal without factual, legal and accounting preconditions is refused.
    await expect(
      w.corrections.reverse(
        APPROVER,
        disposalId,
        await dto(AssetJourneyDisposalReversalDto, {
          organizationId: SCHOOL_A,
          intent_id: intent(),
          custodyRecoverable: true,
          custodyVerificationRef: 'CV-2',
          accountingRef: 'JE-REV-2',
          reason: 'buyer returned it',
        }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ASSET_DISPOSAL_PRECONDITION_FAILED,
    });
    // The asset stays physically disposed; no fabricated return.
    expect(w.t.assets[0]).toMatchObject({
      status: 'disposed',
      custody_version: 8,
    });
    expect(w.t.asset_disposals[0].state).toBe('DISPOSED');
    expect(w.t.asset_disposal_corrections.map((c) => c.kind)).toEqual([
      'FORWARD',
    ]);
    expect(w.t.asset_disposal_evidence).toEqual(evidence);
    // Even a direct status write is rejected by the terminal-state trigger.
    await expect(
      w.db.assets.updateMany({
        where: { id: S.id },
        data: { status: 'available' },
      }),
    ).rejects.toMatchObject({ code: 'P0001' });
  });

  it('BP-BLUEPRINT-0761-AC-001: A threshold crossing yields only an advisory', async () => {
    const ITEM = uuid('b0000000', 1);
    const REQ = uuid('90000000', 3);
    const updatedAt = new Date('2026-12-01T08:00:00Z');
    const w = makeWorld([], {
      store_items: [
        {
          id: ITEM,
          tenant_id: TENANT,
          organization_id: SCHOOL_A,
          current_quantity: new Prisma.Decimal('4'),
          min_stock_level: new Prisma.Decimal('5'),
          unit: 'box',
          updated_at: updatedAt,
          is_active: true,
        },
        {
          id: uuid('b0000000', 2),
          tenant_id: TENANT,
          organization_id: SCHOOL_A,
          current_quantity: new Prisma.Decimal('40'),
          min_stock_level: new Prisma.Decimal('5'),
          unit: 'box',
          updated_at: updatedAt,
          is_active: true,
        },
      ],
      purchase_requisitions: [
        {
          id: REQ,
          tenant_id: TENANT,
          organization_id: SCHOOL_A,
          status: 'approved',
          requested_by: OFFICER,
          approved_by: APPROVER,
        },
      ],
    });
    // Purchasing and payment are disabled: the job is not admitted and reads nothing.
    const job = new AssetJourneyAdvisoriesJob(asPrisma(w.db), w.advisories);
    await expect(job.run()).resolves.toEqual({
      admitted: false,
      scopes: 0,
      created: 0,
      truncated: false,
    });
    expect(w.world.calls).toEqual([]);
    // The threshold crossing emits only the approved advisory.
    await expect(
      w.advisories.evaluateThresholds(TENANT, SCHOOL_A),
    ).resolves.toEqual({ created: 1, nextCursor: null });
    expect(w.t.stock_advisories).toHaveLength(1);
    expect(w.t.stock_advisories[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      item_id: ITEM,
      threshold: new Prisma.Decimal('5'),
      observed: new Prisma.Decimal('4'),
      source_version: `${updatedAt.toISOString()}|4`,
    });
    expect(w.t.purchase_commitments ?? []).toEqual([]);
    expect(w.t.purchase_orders).toEqual([]);
    expect(w.t.purchase_requisitions[0].status).toBe('approved');
    // A separately authorized purchase may proceed afterwards.
    const commitment = present(
      await w.acquisition.recordCommitment(
        OFFICER,
        REQ,
        await dto(AssetJourneyCommitmentDto, {
          organizationId: SCHOOL_A,
          intent_id: intent(),
          lineRef: 'L1',
          orderRef: 'PO-9',
          quantity: '10',
          unit: 'box',
          amount: '500.00',
          currency: 'KES',
        }),
      ),
    );
    // A partial receipt and its duplicate reconcile to one receipt and the same source version.
    const receipt = async () =>
      w.acquisition.recordReceipt(
        OFFICER,
        await dto(AssetJourneyReceiptDto, {
          organizationId: SCHOOL_A,
          intent_id: intent(),
          commitmentId: commitment.id,
          deliveryRef: 'DN-9',
          deliveredQuantity: '6',
          unit: 'box',
          receivedAt: '2026-12-02T08:00:00Z',
        }),
      );
    const partial = await receipt();
    const duplicate = await receipt();
    expect(duplicate.receipt.id).toBe(partial.receipt.id);
    expect(w.t.asset_receipts).toHaveLength(1);
    await expect(
      w.advisories.evaluateThresholds(TENANT, SCHOOL_A),
    ).resolves.toEqual({ created: 0, nextCursor: null });
    expect(w.t.stock_advisories).toHaveLength(1);
    expect(w.t.purchase_orders).toEqual([]);
  });

  it('BP-BLUEPRINT-0762-AC-001: Reports keep disposed and missing assets and separate currencies', async () => {
    const w = makeWorld([
      asset(11, { status: 'in_use' }),
      asset(12, {
        status: 'disposed',
        purchase_price: new Prisma.Decimal('200'),
        purchase_currency: 'USD',
      }),
      asset(13, { status: 'lost', purchase_price: new Prisma.Decimal('500') }),
      asset(14, {
        purchase_date: null,
        purchase_price: null,
        purchase_currency: null,
      }),
      // Acquired after the as-of date: absent, not zero-valued.
      asset(15, { purchase_date: new Date('2026-12-05T00:00:00Z') }),
      // Another school leaf and another tenant: outside the cohort.
      asset(16, { organization_id: SCHOOL_B }),
      asset(17, { tenant_id: TENANT_2, organization_id: SCHOOL_C }),
    ]);
    const query = async (body: Row) =>
      pipe.transform(
        { organizationId: SCHOOL_A, asOf: '2026-11-30T00:00:00Z', ...body },
        { type: 'query', metatype: AssetJourneyReportQueryDto },
      ) as Promise<AssetJourneyReportQueryDto>;
    const register = await w.reports.register(OFFICER, await query({}));
    expect(register.cohort).toEqual({
      organizationId: SCHOOL_A,
      asOf: '2026-11-30T00:00:00.000Z',
      total: 4,
    });
    expect(
      register.data.map((r: Row) => [r.assetCode, r.state, r.missing]),
    ).toEqual([
      ['AS-11', 'ACTIVE', []],
      ['AS-12', 'DISPOSED', []],
      ['AS-13', 'MISSING', []],
      [
        'AS-14',
        'ACTIVE',
        ['purchase_date', 'purchase_price', 'purchase_currency'],
      ],
    ]);
    expect(register.completeness).toEqual({
      rowsWithMissingFields: 1,
      sourceVersion: 'assets.custody_version',
    });
    // Valuation is partitioned per currency and never summed across them.
    const valuation = await w.reports.valuation(OFFICER, await query({}));
    expect(valuation).toMatchObject({
      valuationStatus: 'POLICY_MISSING',
      basis: 'RECORDED_PURCHASE_COST',
      partitions: [
        { currency: 'KES', assetCount: 2, recordedCost: '1500.0000' },
        { currency: 'USD', assetCount: 1, recordedCost: '200.0000' },
      ],
      completeness: { currencyMissingCount: 1 },
    });
    // An unauthorized identity field is denied before any read.
    w.world.calls.length = 0;
    await expect(
      w.reports.register(
        OFFICER,
        await query({ fields: 'assetCode,holderEmail' }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ASSET_REPORT_IDENTITY_FIELD_DENIED,
      details: { fields: ['holderEmail'] },
    });
    expect(w.world.calls).toEqual([]);
    // A foreign school answers 404.
    await expect(
      w.reports.register(OFFICER, await query({ organizationId: SCHOOL_C })),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('BP-BLUEPRINT-0763-AC-001: Class activation needs real inputs and a scan never proves custody', async () => {
    const B1 = asset(21, {
      asset_category_id: CAT_UNACTIVATED,
      barcode: 'BC-77',
    });
    const w = makeWorld([B1]);
    const untouched = { ...B1 };
    // Activation without its operating inputs is rejected; nothing is defaulted.
    await expect(
      dto(AssetJourneyClassActivationDto, {
        organizationId: SCHOOL_A,
        intent_id: intent(),
        assetCategoryId: CAT_UNACTIVATED,
        scannerAvailable: true,
      }),
    ).rejects.toMatchObject({ status: 400 });
    expect(w.t.asset_class_activation_inputs).toHaveLength(1);
    // The dependent operation is blocked with the missing inputs named.
    const requested = present(
      await w.disposal.request(
        OFFICER,
        await dto(AssetJourneyDisposalRequestDto, {
          organizationId: SCHOOL_A,
          intent_id: intent(),
          assetId: B1.id,
          method: 'DONATION',
          reason: 'surplus',
          review: { valuation: true, data: true, safety: true },
          baseCustodyVersion: 7,
        }),
      ),
    );
    await w.disposal.approve(
      APPROVER,
      requested.id,
      await dto(AssetJourneyDisposalApprovalDto, {
        organizationId: SCHOOL_A,
        intent_id: intent(),
        decision: 'APPROVE',
      }),
    );
    await expect(
      w.disposal.complete(
        OFFICER,
        requested.id,
        await dto(AssetJourneyDisposalEvidenceDto, {
          organizationId: SCHOOL_A,
          intent_id: intent(),
          evidenceKind: 'DONATION',
          evidenceRef: 'EV-DON-1',
          accountingRef: 'JE-DON-1',
        }),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ASSET_CLASS_INPUTS_MISSING,
      details: { missing: [...CLASS_ACTIVATION_INPUTS] },
    });
    expect(w.t.assets[0]).toEqual(untouched);
    // A barcode scanned at an unverified location is an identity hint only.
    const scan = async (deviceSequence: number) =>
      w.scans.ingest(
        OFFICER,
        await dto(AssetJourneyScanBatchDto, {
          organizationId: SCHOOL_A,
          items: [
            {
              schemaVersion: 1,
              principalId: OFFICER,
              deviceId: 'scanner-1',
              deviceSequence,
              identityHint: 'BC-77',
              baseVersion: 7,
              quantity: '1',
              unit: 'each',
              capturedAt: '2026-12-01T08:00:00Z',
            },
          ],
        }),
      );
    await expect(scan(1)).resolves.toEqual({
      results: [
        {
          result: 'CONFLICT',
          reason: 'CLASS_INPUTS_MISSING',
          deviceSequence: 1,
        },
      ],
    });
    // With real inputs recorded the scan applies, but still changes no custody.
    await w.activation.record(
      OFFICER,
      await dto(AssetJourneyClassActivationDto, {
        organizationId: SCHOOL_A,
        intent_id: intent(),
        assetCategoryId: CAT_UNACTIVATED,
        deviceNetwork: 'school wifi',
        partLeadTimeDays: 10,
        maintenanceLeadTimeDays: 5,
        powerEnvironment: 'grid',
        scannerAvailable: true,
        localUnit: 'each',
        localCurrency: 'KES',
        procurementAccountingRef: 'PA-2',
        specialistSafetyRef: 'SAFE-2',
      }),
    );
    await expect(scan(2)).resolves.toEqual({
      results: [
        {
          result: 'APPLIED',
          reason: null,
          currentVersion: 7,
          deviceSequence: 2,
        },
      ],
    });
    expect(w.t.asset_scan_intents.map((s) => s.identity_hint)).toEqual([
      'BC-77',
      'BC-77',
    ]);
    // Custody still requires counts, variance review and an attributable handover.
    expect(w.t.assets[0]).toEqual(untouched);
    expect(w.t.asset_reservations ?? []).toEqual([]);
    expect(w.t.asset_handovers ?? []).toEqual([]);
    expect(w.world.calls.filter((c) => c.startsWith('assets.update'))).toEqual(
      [],
    );
  });

  it('BP-BLUEPRINT-0765-AC-001: Offline scans replay as typed intents and never become authority', async () => {
    const Z = asset(31, { barcode: 'BC-9' });
    const w = makeWorld([Z]);
    const item = (over: Row = {}) => ({
      schemaVersion: 1,
      principalId: OFFICER,
      deviceId: 'scanner-9',
      deviceSequence: 1,
      identityHint: 'BC-9',
      baseVersion: 7,
      quantity: '1',
      unit: 'each',
      capturedAt: '2026-12-01T07:00:00Z',
      ...over,
    });
    // Captured offline at version 7; custody then changes through a real handover.
    const res = present(
      await w.handover.reserve(
        OFFICER,
        Z.id,
        await dto(AssetJourneyReservationDto, {
          organizationId: SCHOOL_A,
          intent_id: intent(),
          recipientId: RECIPIENT,
          baseCustodyVersion: 7,
        }),
      ),
    );
    const HANDOVER = uuid('a0000000', 9);
    await w.handover.createHandover(
      OFFICER,
      await dto(AssetJourneyHandoverDto, {
        organizationId: SCHOOL_A,
        handoverId: HANDOVER,
        reservationId: res.id,
      }),
    );
    await w.handover.acknowledge(
      RECIPIENT,
      HANDOVER,
      await dto(AssetJourneyAcknowledgementDto, {
        organizationId: SCHOOL_A,
        intent_id: intent(),
      }),
    );
    const custody = { ...w.t.assets[0] };
    expect(custody).toMatchObject({
      custody_version: 8,
      assigned_to: uuid('70000000', 5),
    });
    const batch = async (items: Row[]) =>
      w.scans.ingest(
        OFFICER,
        await dto(AssetJourneyScanBatchDto, {
          organizationId: SCHOOL_A,
          items,
        }),
      );
    // The same scan replayed twice after the custody change.
    const first = await batch([
      item(),
      item({ deviceSequence: 2, schemaVersion: 2 }),
    ]);
    expect(first.results).toEqual([
      {
        result: 'STALE_CUSTODY',
        reason: null,
        currentVersion: 8,
        deviceSequence: 1,
      },
      {
        result: 'UNSUPPORTED_VERSION',
        reason: 'SCHEMA_VERSION',
        deviceSequence: 2,
      },
    ]);
    const second = await batch([item()]);
    expect(second.results).toEqual([
      { result: 'DUPLICATE', reason: null, deviceSequence: 1 },
    ]);
    // A reused sequence with another body is a conflict, never a fresh scan.
    const reused = await batch([item({ baseVersion: 8 })]);
    expect(reused.results).toEqual([
      { result: 'CONFLICT', reason: 'SEQUENCE_REUSED', deviceSequence: 1 },
    ]);
    // The indeterminate receipt reconciles against the one original intent.
    expect(w.t.asset_scan_intents).toHaveLength(1);
    expect(w.t.asset_scan_intents[0]).toMatchObject({
      principal_id: OFFICER,
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      asset_id: Z.id,
      base_version: 7,
      device_sequence: BigInt(1),
      unit: 'each',
    });
    expect(w.t.asset_scan_results.map((r) => r.result)).toEqual([
      'STALE_CUSTODY',
    ]);
    // No ownership or stock authority: custody, holder and reservations are unchanged.
    expect(w.t.assets[0]).toEqual(custody);
    expect(w.t.asset_reservations).toHaveLength(1);
    // Secrets in the payload and oversized batches are refused with no effect.
    const before = w.t.asset_scan_intents.length;
    await expect(
      w.scans.ingest(OFFICER, {
        organizationId: SCHOOL_A,
        items: [{ ...item({ deviceSequence: 5 }), access_token: 't' }],
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_SCAN_PAYLOAD_FORBIDDEN });
    await expect(
      w.scans.ingest(OFFICER, {
        organizationId: SCHOOL_A,
        items: Array.from({ length: 101 }, (_, i) =>
          item({ deviceSequence: 100 + i }),
        ),
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.ASSET_SCAN_BATCH_TOO_LARGE });
    expect(w.t.asset_scan_intents).toHaveLength(before);
    // Another tenant's principal cannot replay into this school.
    await expect(
      w.scans.ingest(FOREIGN, {
        organizationId: SCHOOL_A,
        items: [item({ principalId: FOREIGN, deviceSequence: 7 })],
      } as never),
    ).rejects.toMatchObject({ status: 404 });
    expect(w.t.asset_scan_intents).toHaveLength(before);
  });
});
