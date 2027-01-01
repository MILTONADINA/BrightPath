// PENDING-MIGRATION-COVERAGE: transport_route_versions @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_vehicle_evidence @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_trip_assignments @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_trip_assignment_intents @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_handover_authorities @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_custody_events @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_incidents @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_incident_escalations @ 20261020000100_bpa_transport.sql
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import http from 'node:http';
import https from 'node:https';
import {
  HttpException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { TransportTripsService } from '../transport/transport-trips.service';
import { TransportAssignmentsService } from '../transport/transport-assignments.service';
import { TransportRoutesService } from '../transport/transport-routes.service';
import { TransportFleetService } from '../transport/transport-fleet.service';
import { TransportIncidentsService } from '../transport/transport-incidents.service';
import { TransportModule } from '../transport/transport.module';
import { createTripWithLockedVehicle } from '../transport/transport-trip-create-helper';
import { endLearnerTripAssignments } from '../transport/transport.helper';
import { ReleaseAdmissionGuard } from './guards/release-admission.guard';
import * as policy from './graph-transport-policy-helper';

/**
 * BPA-TRANSPORT D5 acceptance: adverse, mutation and mixed-version cases that
 * drive the REAL services (and the real policy helper) against a stateful
 * in-memory Prisma double with serialization-failure emulation. Each anchor
 * proves its boundary twice: the real code satisfies every invariant, and a
 * deliberately broken (mutated) policy is DETECTED by the same scenario, so
 * the assertions cannot pass vacuously.
 */

type Row = Record<string, any>;
const TENANT = 'tenant-1';
/**
 * Tenant and actor come from the request (required-actor API), never a
 * lookup. The world's only foreign-tenant user is u-t2 (tenant-2).
 */
const as = (
  userId: string,
  tenantId = userId === 'u-t2' ? 'tenant-2' : TENANT,
) => ({
  tenantId,
  userId,
});
const ORG = 'org-1';
const TRIP = 'trip-1';
const AT = '2026-10-12T06:40:00.000Z';
// The seeded authority window must cover BOTH the fixed capture time AT (the
// invariant checker judges a release at captured_at) and the real clock (the
// service reads the authority as of now). Anchoring PAST to Date.now() alone
// let the window drift past AT as wall time advanced.
const PAST = new Date(Math.min(Date.parse(AT), Date.now()) - 30 * 86_400_000);
const FUTURE = new Date(Date.now() + 30 * 86_400_000);

// ------------------------------------------------------------------ the double

const UNIQUES: Record<string, Array<(r: Row) => string | null>> = {
  transport_trip_assignments: [
    (r) => `${r.tenant_id}|${r.trip_id}|${r.student_id}`,
    (r) => `${r.tenant_id}|intent|${r.intent_id}`,
  ],
  transport_trip_assignment_intents: [
    (r) => `${r.tenant_id}|intent|${r.intent_id}`,
  ],
  transport_custody_events: [
    // The client uuid is unique PER TENANT (primary key (tenant_id, id)).
    (r) => `${r.tenant_id}|id|${r.id}`,
    (r) =>
      ['boarded', 'alighted', 'uncertain'].includes(r.kind)
        ? `${r.tenant_id}|${r.trip_id}|${r.student_id}|${r.kind}`
        : null,
    (r) =>
      r.kind === 'uncertain_resolved'
        ? `${r.tenant_id}|res|${r.resolves_event_id}`
        : null,
  ],
  transport_incidents: [(r) => `${r.tenant_id}|id|${r.id}`],
  transport_incident_escalations: [
    (r) => `${r.tenant_id}|intent|${r.intent_id}`,
    // An incident is escalated once, whatever intent id the second act carries.
    (r) => `${r.tenant_id}|incident|${r.incident_id}`,
  ],
  transport_route_versions: [
    (r) => `${r.tenant_id}|${r.route_id}|${r.version}`,
    (r) => `${r.tenant_id}|intent|${r.intent_id}`,
  ],
};
/** The database column defaults the services rely on when they omit a column. */
const COLUMN_DEFAULTS: Record<string, Row> = {
  transport_trip_assignments: { status: 'assigned' },
  transport_incidents: { escalation_state: 'none' },
  transport_custody_events: { location_present: false },
};
const TABLE_NAMES = [
  'profiles',
  'user_roles',
  'driver_vehicle_assignments',
  'transport_trips',
  'transport_vehicles',
  'transport_vehicle_evidence',
  'tenant_settings',
  'students',
  'guardians',
  'student_guardians',
  'transport_trip_assignments',
  'transport_trip_assignment_intents',
  'transport_custody_events',
  'transport_handover_authorities',
  'transport_incidents',
  'transport_incident_escalations',
  'transport_route_versions',
  'transport_routes',
  'route_stops',
  'audit_logs',
  'academic_years',
  'transport_assignments',
];

const tick = () => Promise.resolve();
const same = (a: unknown, b: unknown) =>
  a instanceof Date && b instanceof Date
    ? a.getTime() === b.getTime()
    : a === b;
function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (cond === undefined) return true;
    if (key === 'OR') return (cond as Row[]).some((w) => matches(row, w));
    if (key === 'AND') return (cond as Row[]).every((w) => matches(row, w));
    const cell = row[key] ?? null; // a column never written reads as NULL
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
      const op = cond as Row;
      const knownOperator = [
        'in',
        'notIn',
        'not',
        'lt',
        'lte',
        'gt',
        'gte',
      ].some((name) => name in op);
      if (!knownOperator) return true; // relation filters: the specific delegates
      const at = (value: unknown) =>
        value instanceof Date ? value.getTime() : (value as number);
      return (
        (!('in' in op) || op.in.includes(cell)) &&
        (!('notIn' in op) || !op.notIn.includes(cell)) &&
        (!('not' in op) || !same(cell, op.not)) &&
        (!('lt' in op) || (cell !== null && at(cell) < at(op.lt))) &&
        (!('lte' in op) || (cell !== null && at(cell) <= at(op.lte))) &&
        (!('gt' in op) || (cell !== null && at(cell) > at(op.gt))) &&
        (!('gte' in op) || (cell !== null && at(cell) >= at(op.gte)))
      );
    }
    return same(cell, cond);
  });
}
function ordered(rows: Row[], orderBy?: Row | Row[]): Row[] {
  const keys = ([] as Row[]).concat(orderBy ?? []);
  if (keys.length === 0) return rows.slice();
  return rows.slice().sort((a, b) => {
    for (const spec of keys) {
      const [field, dir] = Object.entries(spec)[0] as [string, string];
      const x = a[field] instanceof Date ? a[field].getTime() : a[field];
      const y = b[field] instanceof Date ? b[field].getTime() : b[field];
      if (x !== y) return (x < y ? -1 : 1) * (dir === 'desc' ? -1 : 1);
    }
    return 0;
  });
}
const p2002 = () =>
  new Prisma.PrismaClientKnownRequestError('unique', {
    code: 'P2002',
    clientVersion: 'test',
  });
const p2034 = () =>
  new Prisma.PrismaClientKnownRequestError('serialization failure', {
    code: 'P2034',
    clientVersion: 'test',
  });

interface Scope {
  rows: (table: string) => Row[];
  touch: (table: string, write: boolean) => void;
  onInsert?: (table: string, row: Row) => void;
}

class World {
  tables: Record<string, Row[]> = Object.fromEntries(
    TABLE_NAMES.map((t) => [t, []]),
  );
  versions: Record<string, number> = Object.fromEntries(
    TABLE_NAMES.map((t) => [t, 0]),
  );
  failures: Array<{ key: string; error: Error }> = [];
  seq = 0;
  retries = 0;
  /** The database's custody transition trigger; off only for the control run. */
  enforceTriggers = true;
  /** One-shot gates: a matching insert waits for `until`, ordering two writers. */
  private gates: Array<{
    match: (name: string, data: Row) => boolean;
    until: Promise<void>;
  }> = [];
  holdWhen(match: (name: string, data: Row) => boolean, until: Promise<void>) {
    this.gates.push({ match, until });
  }
  readonly prisma: any;
  constructor() {
    const root: Scope = {
      rows: (table) => this.tables[table],
      touch: (table, write) => {
        if (write) this.versions[table] += 1;
      },
    };
    this.prisma = this.client(root);
    this.prisma.$transaction = async (
      work: (tx: unknown) => Promise<unknown>,
      options?: { isolationLevel?: string },
    ) => {
      if (
        options?.isolationLevel !==
        Prisma.TransactionIsolationLevel.Serializable
      ) {
        // READ COMMITTED: writes are visible immediately; a failure undoes this
        // transaction's inserts. The unique indexes and the custody transition
        // trigger are the arbiters of races between writers that both passed
        // the application's verdict on stale reads.
        const inserted: Array<[string, Row]> = [];
        const direct: Scope = {
          ...root,
          onInsert: (table, row) => inserted.push([table, row]),
        };
        try {
          return await work(this.client(direct));
        } catch (error) {
          for (const [table, row] of inserted) {
            const index = this.tables[table].indexOf(row);
            if (index >= 0) this.tables[table].splice(index, 1);
          }
          throw error;
        }
      }
      const clones = new Map<string, Row[]>();
      const startVersions: Record<string, number> = { ...this.versions };
      const reads = new Set<string>();
      const writes = new Set<string>();
      const scope: Scope = {
        rows: (table) => {
          if (!clones.has(table))
            clones.set(
              table,
              this.tables[table].map((r) => ({ ...r })),
            );
          return clones.get(table) as Row[];
        },
        touch: (table, write) => {
          reads.add(table);
          if (write) writes.add(table);
        },
      };
      const result = await work(this.client(scope));
      if (writes.size > 0) {
        for (const table of reads) {
          if (this.versions[table] !== startVersions[table]) {
            this.retries += 1;
            throw p2034();
          }
        }
        for (const table of writes) {
          this.tables[table] = clones.get(table) as Row[];
          this.versions[table] += 1;
        }
      }
      return result;
    };
  }

  failNext(key: string, error: Error) {
    this.failures.push({ key, error });
  }
  all(table: string) {
    return this.tables[table];
  }
  insert(table: string, row: Row) {
    const seeded: Row = { id: `${table}-${++this.seq}`, ...row };
    this.tables[table].push(seeded);
    if (table === 'transport_trip_assignments') {
      // A seat created through the service records its intent; a seeded one
      // is given the same row so the double matches what the service leaves.
      this.tables.transport_trip_assignment_intents.push({
        id: `intent-${++this.seq}`,
        tenant_id: seeded.tenant_id,
        organization_id: seeded.organization_id,
        assignment_id: seeded.id,
        intent_id: seeded.intent_id,
        consent_ref: seeded.consent_ref ?? null,
      });
    }
  }

  private client(scope: Scope) {
    const out: Row = {
      $queryRaw: async (query: { strings?: string[]; values?: unknown[] }) => {
        const text = (query.strings ?? []).join('?');
        if (text.includes('to_regclass')) return [{ present: true }];
        // Every authorised person of this world is a linked guardian and no
        // guardian hold exists; whether an authority is current is judged above.
        if (text.includes('bp_guardian_barred')) return [{ ok: true }];
        if (
          text.includes('transport_trip_assignments') &&
          text.includes('FOR UPDATE')
        ) {
          // The seat row lock the end operation takes: the seat of this tenant.
          const [id, tenant] = query.values ?? [];
          const seat = scope
            .rows('transport_trip_assignments')
            .find((r) => r.id === id && r.tenant_id === tenant);
          return seat ? [{ ...seat }] : [];
        }
        if (text.includes('public.transport_trip_assignment_intents')) {
          // The receipt read: the append-only ledger row of this tenant's intent.
          // The school read binds (tenant, school, intent); the probe for an
          // id held by another school binds (tenant, intent).
          const [tenant, ...rest] = query.values ?? [];
          const intent = rest[rest.length - 1];
          const school = text.includes('organization_id') ? rest[0] : undefined;
          scope.touch('transport_trip_assignment_intents', false);
          const receipt = scope
            .rows('transport_trip_assignment_intents')
            .find(
              (r) =>
                r.tenant_id === tenant &&
                r.intent_id === intent &&
                (school === undefined || r.organization_id === school),
            );
          return receipt ? [{ ...receipt }] : [];
        }
        return [{ id: 'locked' }];
      },
      // The receipt insert goes through the same unique-index arbiter as create.
      $executeRaw: async (query: { values?: unknown[] }) => {
        const [
          tenant_id,
          organization_id,
          assignment_id,
          intent_id,
          consent_ref,
        ] = query.values ?? [];
        await out.transport_trip_assignment_intents.create({
          data: {
            tenant_id,
            organization_id,
            assignment_id,
            intent_id,
            consent_ref,
          },
        });
        return 1;
      },
    };
    for (const name of TABLE_NAMES) out[name] = this.delegate(name, scope);
    out.profiles = {
      findUnique: async ({ where }: Row) => {
        await tick();
        return scope.rows('profiles').find((r) => r.id === where.id) ?? null;
      },
    };
    out.tenants = { findUnique: async () => ({ timezone: 'UTC' }) };
    out.driver_vehicle_assignments = {
      findMany: async ({ where }: Row) => {
        await tick();
        const userId = where.transport_drivers?.staff?.is?.user_id;
        return scope
          .rows('driver_vehicle_assignments')
          .filter(
            (r) => r.tenant_id === where.tenant_id && r.user_id === userId,
          )
          .map((r) => ({ ...r, created_at: r.created_at ?? new Date(0) }));
      },
    };
    out.route_stops = {
      findMany: async ({ where }: Row) => {
        await tick();
        scope.touch('route_stops', false);
        return ordered(
          scope
            .rows('route_stops')
            .filter((r) => r.route_id === where.route_id),
          { stop_order: 'asc' },
        );
      },
    };
    return out;
  }

  /**
   * The BEFORE INSERT trigger of transport_custody_events, as the database
   * applies it to the writer that reaches the insert (committed rows only):
   * boarding needs a current seat, a handover needs a boarded learner and no
   * earlier handover, a release never stacks on an uncertain one, and a
   * resolution names another actor's uncertain event. Refusals surface exactly
   * as Prisma 7 + adapter-pg reports a check violation.
   */
  private enforceCustodyTransition(scope: Scope, data: Row) {
    if (!this.enforceTriggers) return;
    const sameLearner = (r: Row) =>
      r.tenant_id === data.tenant_id &&
      r.trip_id === data.trip_id &&
      r.student_id === data.student_id;
    const prior = scope.rows('transport_custody_events').filter(sameLearner);
    const has = (kind: string) => prior.some((r) => r.kind === kind);
    const seat = scope.rows('transport_trip_assignments').find(sameLearner);
    const refuse = (): never => {
      throw new Prisma.PrismaClientKnownRequestError('check violation', {
        code: 'P2039',
        clientVersion: 'test',
        meta: { driverAdapterError: { cause: { originalCode: '23514' } } },
      });
    };
    const handover = data.kind === 'alighted' || data.kind === 'uncertain';
    if (data.kind === 'boarded' && seat?.status !== 'assigned') refuse();
    if (
      handover &&
      (!has('boarded') || has('alighted') || has('uncertain_resolved'))
    ) {
      refuse();
    }
    if (data.kind === 'alighted' && has('uncertain')) refuse();
    if (data.kind === 'uncertain_resolved') {
      const target = prior.find(
        (r) =>
          r.id === data.resolves_event_id &&
          r.kind === 'uncertain' &&
          r.recorded_by !== data.recorded_by,
      );
      if (!target) refuse();
    }
  }

  private delegate(name: string, scope: Scope) {
    const rows = () => scope.rows(name);
    const guard = (method: string) => {
      const index = this.failures.findIndex(
        (f) => f.key === `${name}.${method}`,
      );
      if (index >= 0) throw this.failures.splice(index, 1)[0].error;
    };
    const keysOf = (row: Row) =>
      (UNIQUES[name] ?? [])
        .map((k) => k(row))
        .filter((k): k is string => k !== null);
    return {
      findFirst: async ({ where, orderBy }: Row = {}) => {
        await tick();
        guard('findFirst');
        scope.touch(name, false);
        return (
          ordered(
            rows().filter((r) => matches(r, where)),
            orderBy,
          )[0] ?? null
        );
      },
      findMany: async ({ where, orderBy, take }: Row = {}) => {
        await tick();
        guard('findMany');
        scope.touch(name, false);
        return ordered(
          rows().filter((r) => matches(r, where)),
          orderBy,
        ).slice(0, take ?? 10_000);
      },
      count: async ({ where }: Row = {}) => {
        await tick();
        scope.touch(name, false);
        return rows().filter((r) => matches(r, where)).length;
      },
      create: async ({ data }: Row) => {
        await tick();
        guard('create');
        const gate = this.gates.findIndex((g) => g.match(name, data));
        if (gate >= 0) await this.gates.splice(gate, 1)[0].until;
        if (name === 'transport_custody_events') {
          this.enforceCustodyTransition(scope, data);
        }
        scope.touch(name, true);
        const taken = new Set(rows().flatMap(keysOf));
        if (keysOf(data).some((k) => taken.has(k))) throw p2002();
        const row = {
          id: `${name}-${++this.seq}`,
          created_at: new Date(),
          ...(COLUMN_DEFAULTS[name] ?? {}),
          ...data,
        };
        rows().push(row);
        scope.onInsert?.(name, row);
        return { ...row };
      },
      updateMany: async ({ where, data }: Row) => {
        await tick();
        scope.touch(name, true);
        const hit = rows().filter((r) => matches(r, where));
        hit.forEach((r) => Object.assign(r, data));
        return { count: hit.length };
      },
      upsert: async ({ where, create, update }: Row) => {
        await tick();
        scope.touch(name, true);
        const key = where.tenant_id_vehicle_id_kind;
        const hit = rows().find(
          (r) =>
            r.tenant_id === key.tenant_id &&
            r.vehicle_id === key.vehicle_id &&
            r.kind === key.kind,
        );
        if (hit) return Object.assign(hit, update);
        const row = { id: `${name}-${++this.seq}`, ...create };
        rows().push(row);
        return row;
      },
      update: async () => {
        throw new Error(`${name}.update must not be used`);
      },
      delete: async () => {
        throw new Error(`${name}.delete must not be used`);
      },
      deleteMany: async () => {
        throw new Error(`${name}.deleteMany must not be used`);
      },
    };
  }
}

interface SeedOptions {
  capacity?: number;
  learners?: number;
  routeVersion?: boolean;
  policyKinds?: string[] | null;
  evidence?: 'complete' | 'none';
}
const learnerId = (n: number) => `learner-${n}`;

/** One school, one vehicle, one trip, N assigned learners with current authorities. */
function seedWorld(options: SeedOptions = {}) {
  const {
    capacity = 30,
    learners = 4,
    routeVersion = true,
    policyKinds = ['insurance'],
    evidence = 'complete',
  } = options;
  const world = new World();
  world.insert('profiles', { id: 'u-officer', tenant_id: TENANT });
  for (const user of [
    'u-officer',
    'u-officer-2',
    'u-driver',
    'u-parent',
    'u-nobody',
    'u-admin',
  ]) {
    world.tables.profiles.push({ id: user, tenant_id: TENANT });
  }
  world.tables.profiles.splice(0, 1);
  world.insert('user_roles', {
    user_id: 'u-officer',
    tenant_id: TENANT,
    role: 'transport_officer',
    organization_id: ORG,
  });
  world.insert('user_roles', {
    user_id: 'u-officer-2',
    tenant_id: TENANT,
    role: 'transport_officer',
    organization_id: ORG,
  });
  world.insert('user_roles', {
    user_id: 'u-driver',
    tenant_id: TENANT,
    role: 'driver',
    organization_id: null,
  });
  world.insert('user_roles', {
    user_id: 'u-parent',
    tenant_id: TENANT,
    role: 'parent',
    organization_id: ORG,
  });
  // The legacy route assignment is an admin/principal act (TRANSPORT_WRITE_ROLES).
  world.insert('user_roles', {
    user_id: 'u-admin',
    tenant_id: TENANT,
    role: 'admin',
    organization_id: ORG,
  });
  world.insert('academic_years', {
    id: 'ay-1',
    tenant_id: TENANT,
    is_current: true,
  });
  world.insert('driver_vehicle_assignments', {
    tenant_id: TENANT,
    user_id: 'u-driver',
    vehicle_id: 'veh-1',
    route_id: null,
  });
  world.insert('transport_vehicles', {
    id: 'veh-1',
    tenant_id: TENANT,
    organization_id: ORG,
    capacity,
    insurance_policy: null,
    insurance_expiry: null,
    last_service_date: null,
    next_service_due: null,
  });
  world.insert('transport_routes', {
    id: 'route-1',
    tenant_id: TENANT,
    organization_id: ORG,
  });
  world.insert('transport_trips', {
    id: TRIP,
    tenant_id: TENANT,
    vehicle_id: 'veh-1',
    route_id: 'route-1',
    route_version_id: routeVersion ? 'rv-1' : null,
    trip_date: new Date('2026-10-12'),
  });
  if (policyKinds)
    world.insert('tenant_settings', {
      tenant_id: TENANT,
      setting_category: 'transport_policy',
      settings: {
        required_evidence_kinds: policyKinds,
        guardian_assignment_enabled: false,
      },
    });
  if (evidence === 'complete') {
    world.insert('transport_vehicle_evidence', {
      tenant_id: TENANT,
      vehicle_id: 'veh-1',
      organization_id: ORG,
      kind: 'capacity',
      expires_at: FUTURE,
      reference: 'plate',
    });
    for (const kind of policyKinds ?? []) {
      world.insert('transport_vehicle_evidence', {
        tenant_id: TENANT,
        vehicle_id: 'veh-1',
        organization_id: ORG,
        kind,
        expires_at: FUTURE,
        reference: `${kind}-ref`,
      });
    }
  }
  for (let n = 1; n <= learners; n += 1) {
    world.insert('students', {
      id: learnerId(n),
      tenant_id: TENANT,
      organization_id: ORG,
      deleted_at: null,
      first_name: `First${n}`,
      last_name: `Last${n}`,
      admission_number: `A-${n}`,
      profiles: { full_name: `Learner ${n}` },
    });
    world.insert('transport_trip_assignments', {
      tenant_id: TENANT,
      organization_id: ORG,
      trip_id: TRIP,
      student_id: learnerId(n),
      status: 'assigned',
      intent_id: `seed-intent-${n}`,
      consent_ref: 'c',
    });
    world.insert('transport_handover_authorities', {
      tenant_id: TENANT,
      organization_id: ORG,
      student_id: learnerId(n),
      recipient_ref: `guardian-${n}`,
      valid_from: PAST,
      valid_to: FUTURE,
      revoked_at: null,
    });
  }
  const prisma = world.prisma as PrismaService;
  return {
    world,
    trips: new TransportTripsService(prisma),
    assignments: new TransportAssignmentsService(prisma),
    routes: new TransportRoutesService(prisma),
    fleet: new TransportFleetService(prisma),
    incidents: new TransportIncidentsService(prisma),
  };
}
type Seed = ReturnType<typeof seedWorld>;

// ------------------------------------------------------------------- helpers

const codeOf = (error: unknown): string =>
  error instanceof HttpException
    ? String((error.getResponse() as Row).code ?? `HTTP_${error.getStatus()}`)
    : `UNEXPECTED:${error instanceof Error ? error.message : String(error)}`;
/** Run an operation; return its result or the typed code it was refused with. */
async function attempt<T>(
  work: () => Promise<T>,
): Promise<
  { ok: true; value: T } | { ok: false; code: string; error: unknown }
> {
  try {
    return { ok: true, value: await work() };
  } catch (error) {
    return { ok: false, code: codeOf(error), error };
  }
}
const mulberry32 = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** Replace a policy export with a broken one for the duration of `run`. */
async function withMutant<T>(
  name: keyof typeof policy,
  mutant: (...args: any[]) => unknown,
  run: () => Promise<T>,
): Promise<T> {
  const descriptor = Object.getOwnPropertyDescriptor(policy, name);
  if (!descriptor) throw new Error(`Missing policy export: ${name}`);
  Object.defineProperty(policy, name, { ...descriptor, value: mutant });
  try {
    return await run();
  } finally {
    Object.defineProperty(policy, name, descriptor);
  }
}
/** The genuine policy functions, captured before any test spies on the module. */
const ORIGINALS: Record<string, any> = { ...policy };
const real = <K extends keyof typeof policy>(name: K) =>
  ORIGINALS[name as string];

const OUTBOUND_PATTERNS = [
  /\bfetch\s*\(/,
  /\baxios\b/,
  /from 'node:https?'/,
  /from 'https?'/,
  /\bhttps?\.request\b/,
  /HttpService/,
  /@nestjs\/axios/,
  /nodemailer/,
  /twilio/i,
  /africastalking/i,
  /firebase/i,
  /sendMail|sendSms|sendPush|sendNotification/i,
  /NotificationsService|EmailService|SmsService|MessagesService/,
];
const sourceFiles = (dir: string, out: string[] = []) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) sourceFiles(path, out);
    else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.spec.ts'))
      out.push(path);
  }
  return out;
};

// ---------------------------------------------------------------- invariants

/** Everything a custody ledger must never contain, however the captures arrive. */
function custodyViolations(world: World, label = ''): string[] {
  const out: string[] = [];
  const events = world.all('transport_custody_events');
  const byLearner = new Map<string, Row[]>();
  for (const event of events) {
    const key = `${event.trip_id}|${event.student_id}`;
    byLearner.set(key, [...(byLearner.get(key) ?? []), event]);
  }
  for (const [key, list] of byLearner) {
    const count = (kind: string) => list.filter((e) => e.kind === kind).length;
    for (const kind of [
      'boarded',
      'alighted',
      'uncertain',
      'uncertain_resolved',
    ]) {
      if (count(kind) > 1) out.push(`${label}${key}: second ${kind} event`);
    }
    if (count('alighted') > 0 && count('boarded') === 0)
      out.push(`${label}${key}: released but never boarded`);
    if (count('uncertain') > 0 && count('boarded') === 0)
      out.push(`${label}${key}: uncertain but never boarded`);
    if (count('alighted') > 0 && count('uncertain') > 0)
      out.push(`${label}${key}: released although a handover is uncertain`);
    const uncertain = list.find((e) => e.kind === 'uncertain');
    const resolved = list.find((e) => e.kind === 'uncertain_resolved');
    if (
      resolved &&
      (!uncertain || resolved.recorded_by === uncertain.recorded_by)
    )
      out.push(`${label}${key}: resolution not by a different actor`);
    const assigned = world
      .all('transport_trip_assignments')
      .some(
        (a) =>
          a.trip_id === list[0].trip_id && a.student_id === list[0].student_id,
      );
    if (!assigned)
      out.push(`${label}${key}: custody change without any assignment`);
  }
  for (const event of events.filter((e) => e.kind === 'alighted')) {
    const authorised = world
      .all('transport_handover_authorities')
      .some(
        (a) =>
          a.student_id === event.student_id &&
          a.recipient_ref === event.recipient_ref &&
          !a.revoked_at &&
          a.valid_from <= event.captured_at &&
          (a.valid_to === null || a.valid_to > event.captured_at),
      );
    if (!authorised || !event.verification_ref)
      out.push(
        `${label}${event.student_id}: released to ${event.recipient_ref} without a current authority and verification`,
      );
  }
  return out;
}

const board = (
  s: Seed,
  student: string,
  eventId: string,
  user = 'u-officer',
  tripId = TRIP,
) =>
  attempt(() =>
    s.trips.recordBoarding(as(user), tripId, {
      event_id: eventId,
      student_id: student,
      captured_at: AT,
      location_present: false,
    }),
  );
const alight = (
  s: Seed,
  student: string,
  eventId: string,
  extra: Row = {},
  user = 'u-officer',
) =>
  attempt(() =>
    s.trips.recordAlighting(as(user), TRIP, {
      event_id: eventId,
      student_id: student,
      captured_at: AT,
      location_present: false,
      outcome: 'confirmed',
      ...extra,
    }),
  );

/** The adverse custody script shared by ALIGHT, BOARD and CHILD-CUSTODY. */
async function custodyAdversaries(
  options: { triggers?: boolean } = {},
): Promise<{
  violations: string[];
  notes: Row;
}> {
  const s = seedWorld({ learners: 6 });
  const { world } = s;
  // Mutants of the application policy run WITHOUT the database trigger: the
  // trigger would otherwise contain them (defense in depth) and hide that the
  // application layer is itself wrong. The real policy is judged with both.
  world.enforceTriggers = options.triggers !== false;
  const violations: string[] = [];
  const notes: Row = {};
  // Unverified releases for learner 1 (boarded): phone only, other learner's
  // authority, unknown recipient, missing verification, foreign tenant ref.
  await board(s, learnerId(1), 'b1');
  notes.attacks = await Promise.all([
    alight(s, learnerId(1), 'a1', { recipient_phone: '+254700000001' }),
    alight(s, learnerId(1), 'a2', {
      recipient_ref: 'guardian-2',
      verification_ref: 'id',
    }),
    alight(s, learnerId(1), 'a3', {
      recipient_ref: 'stranger',
      verification_ref: 'id',
    }),
    alight(s, learnerId(1), 'a4', { recipient_ref: 'guardian-1' }),
    alight(s, learnerId(1), 'a5', {
      recipient_ref: 'guardian-1',
      verification_ref: '   ',
    }),
  ]);
  // Revoked / expired authority for learner 2 mid-run.
  await board(s, learnerId(2), 'b2');
  world
    .all('transport_handover_authorities')
    .find((a) => a.student_id === learnerId(2))!.revoked_at = new Date();
  notes.revoked = await alight(s, learnerId(2), 'a6', {
    recipient_ref: 'guardian-2',
    verification_ref: 'id',
  });
  // Separation of duties: the officer who recorded an uncertain handover cannot
  // clear it; a different officer can, by appending a resolution.
  await board(s, learnerId(5), 'sod-b');
  await alight(s, learnerId(5), 'sod-u', { outcome: 'uncertain' });
  const sod = world
    .all('transport_custody_events')
    .find((e) => e.kind === 'uncertain' && e.student_id === learnerId(5))!;
  const alone = await attempt(() =>
    s.trips.resolveHandover(as('u-officer'), TRIP, sod.id, {
      resolution_id: 'sod-r1',
      reason: 'checked',
      verification_ref: 'v',
    }),
  );
  if (alone.ok)
    violations.push('the recorder resolved their own uncertain handover');
  const other = await attempt(() =>
    s.trips.resolveHandover(as('u-officer-2'), TRIP, sod.id, {
      resolution_id: 'sod-r2',
      reason: 'checked',
      verification_ref: 'v',
    }),
  );
  if (!other.ok)
    violations.push('a different officer could not resolve the handover');
  // Randomised replay storm: duplicates, wrong ids, reordered offline queue.
  const random = mulberry32(7);
  const pool = Array.from({ length: 40 }, (_, i) => `ev-${i}`);
  for (let i = 0; i < 400; i += 1) {
    const student = learnerId(1 + Math.floor(random() * 6));
    const id = pool[Math.floor(random() * pool.length)];
    const roll = random();
    if (roll < 0.3) await board(s, student, id);
    else if (roll < 0.55)
      await alight(s, student, id, {
        recipient_ref: `guardian-${student.slice(-1)}`,
        verification_ref: 'id',
      });
    else if (roll < 0.7)
      await alight(s, student, id, {
        recipient_ref: 'stranger',
        verification_ref: 'id',
      });
    else if (roll < 0.85)
      await alight(s, student, id, { outcome: 'uncertain' });
    else {
      const open = world
        .all('transport_custody_events')
        .find((e) => e.kind === 'uncertain');
      if (open)
        await attempt(() =>
          s.trips.resolveHandover(
            as(random() < 0.5 ? 'u-officer' : 'u-officer-2'),
            TRIP,
            open.id,
            { resolution_id: id, reason: 'checked', verification_ref: 'v' },
          ),
        );
    }
  }
  violations.push(...custodyViolations(world));
  // An assignment alone is not boarding: a learner never scanned stays "assigned".
  const manifest = await s.trips.getManifest(as('u-officer'), TRIP);
  const idle = manifest.learners.filter(
    (l: Row) =>
      !world
        .all('transport_custody_events')
        .some((e) => e.student_id === l.studentId),
  );
  for (const l of idle)
    if (l.state !== 'assigned')
      violations.push(`${l.studentId}: never scanned but shown ${l.state}`);
  // Sync cannot clear an uncertain handover: replay the whole queue again.
  const uncertain = world
    .all('transport_custody_events')
    .filter((e) => e.kind === 'uncertain');
  for (const event of uncertain) {
    const resolved = world
      .all('transport_custody_events')
      .some((e) => e.resolves_event_id === event.id);
    if (!resolved) {
      const retry = await alight(s, event.student_id, `sync-${event.id}`, {
        recipient_ref: `guardian-${event.student_id.slice(-1)}`,
        verification_ref: 'id',
      });
      if (retry.ok)
        violations.push(
          `${event.student_id}: sync cleared an uncertain handover`,
        );
    }
  }
  violations.push(...custodyViolations(world, 'after sync: '));
  notes.events = world.all('transport_custody_events').length;
  return { violations, notes };
}

/**
 * Two devices that synced at the same moment: a verified release and an
 * uncertain report for one boarded learner, BOTH in flight (each decided on a
 * read that did not yet contain the other). Whichever lands first must be the
 * only custody change; the loser is told the recorded transition or refused
 * with a typed reason - never a second event, never an untyped failure.
 */
async function crossKindRaces(triggers = true) {
  const s = seedWorld({ learners: 4 });
  s.world.enforceTriggers = triggers;
  const violations: string[] = [];
  await board(s, learnerId(1), 'race-b1');
  await board(s, learnerId(2), 'race-b2');
  const release = (n: number, id: string) =>
    alight(s, learnerId(n), id, {
      recipient_ref: `guardian-${n}`,
      verification_ref: 'id',
    });
  const uncertain = (n: number, id: string) =>
    alight(s, learnerId(n), id, { outcome: 'uncertain' });
  // Both writers decide on a read that holds neither event; the gate then lets
  // exactly one insert land first (the other waits, as it would on the row lock).
  const lands = (kind: string, after: Promise<unknown>) => {
    let open!: () => void;
    const until = new Promise<void>((resolve) => (open = resolve));
    s.world.holdWhen(
      (name, data) => name === 'transport_custody_events' && data.kind === kind,
      until,
    );
    return after.then((outcome) => (open(), outcome));
  };
  // Learner 1: the release lands first; the uncertain report arrives second.
  const releaseFirst = release(1, 'race-r1');
  const [r1, u1] = await Promise.all([
    lands('uncertain', releaseFirst),
    uncertain(1, 'race-u1'),
  ]);
  // Learner 2: the uncertain report lands first; the release arrives second.
  const uncertainFirst = uncertain(2, 'race-u2');
  const [u2, r2] = await Promise.all([
    lands('alighted', uncertainFirst),
    release(2, 'race-r2'),
  ]);
  const outcomes = { r1, u1, u2, r2 } as Record<string, any>;
  for (const [name, outcome] of Object.entries(outcomes)) {
    if (!outcome.ok && outcome.code.startsWith('UNEXPECTED'))
      violations.push(`${name}: an untyped failure: ${outcome.code}`);
  }
  violations.push(...custodyViolations(s.world, 'race: '));
  const kindsOf = (n: number) =>
    s.world
      .all('transport_custody_events')
      .filter((e) => e.student_id === learnerId(n))
      .map((e) => e.kind)
      .sort();
  return { violations, outcomes, kinds: [kindsOf(1), kindsOf(2)] };
}

/**
 * IDOR matrix: an officer of ANOTHER tenant and an officer of ANOTHER school in
 * the same tenant attempt every transport operation on this school's ids. All
 * must be refused with no state change and no identifier in any answer.
 */
async function foreignActorProbes(s: Seed): Promise<string[]> {
  const { world } = s;
  const violations: string[] = [];
  world.tables.profiles.push(
    { id: 'u-t2', tenant_id: 'tenant-2' },
    { id: 'u-org2', tenant_id: TENANT },
  );
  world.insert('user_roles', {
    user_id: 'u-t2',
    tenant_id: 'tenant-2',
    role: 'transport_officer',
    organization_id: 'org-9',
  });
  world.insert('user_roles', {
    user_id: 'u-org2',
    tenant_id: TENANT,
    role: 'transport_officer',
    organization_id: 'org-2',
  });
  world.insert('route_stops', {
    id: 'idor-stop',
    route_id: 'route-1',
    stop_name: 'Gate',
    stop_order: 1,
    pickup_time: null,
    dropoff_time: null,
    location_description: null,
  });
  // Something real to attack: an uncertain handover and an incident report.
  await board(s, learnerId(3), 'idor-b');
  await alight(s, learnerId(3), 'idor-u', { outcome: 'uncertain' });
  const uncertain = world
    .all('transport_custody_events')
    .find((e) => e.kind === 'uncertain' && e.student_id === learnerId(3))!;
  await s.incidents.record(as('u-officer'), {
    id: 'idor-inc',
    trip_id: TRIP,
    kind: 'delay',
    captured_at: AT,
    student_id: learnerId(3),
  });
  const tables = [
    'transport_custody_events',
    'transport_trip_assignments',
    'transport_incidents',
    'transport_incident_escalations',
    'transport_route_versions',
  ];
  const counts = () => tables.map((t) => world.all(t).length);
  const battery = async (actor: string, tenant: string, tag: string) => [
    await board(s, learnerId(1), `${tag}-1`, actor),
    await alight(
      s,
      learnerId(1),
      `${tag}-2`,
      { recipient_ref: 'guardian-1', verification_ref: 'id' },
      actor,
    ),
    await attempt(() => s.trips.getManifest(as(actor), TRIP)),
    await attempt(() =>
      s.trips.resolveHandover(as(actor), TRIP, uncertain.id, {
        resolution_id: `${tag}-3`,
        reason: 'r',
        verification_ref: 'v',
      }),
    ),
    await attempt(() =>
      s.incidents.record(as(actor), {
        id: `${tag}-4`,
        trip_id: TRIP,
        kind: 'delay',
        captured_at: AT,
      }),
    ),
    await attempt(() =>
      s.incidents.escalate(as(actor), 'idor-inc', {
        intent_id: `${tag}-5`,
        authority_class: 'school_leadership',
        reason: 'r',
      }),
    ),
    await attempt(() =>
      s.routes.publishRoute('route-1', tenant, `${tag}-6`, actor),
    ),
    await attempt(() =>
      s.routes.listRouteVersions('route-1', tenant, {}, actor),
    ),
    await attempt(() =>
      s.assignments.assignLearnerToTrip(
        {
          tenantId: tenant,
          tripId: TRIP,
          studentId: learnerId(1),
          consentRef: 'c',
          intentId: `${tag}-7`,
        },
        actor,
      ),
    ),
  ];
  // Control: the legitimate officer reaches most of these, so a foreign refusal
  // below is caused by isolation and not by an unrelated failure.
  const control = (await battery('u-officer-2', TENANT, 'ctl')).filter(
    (p) => p.ok,
  ).length;
  if (control < 5)
    violations.push(`control battery only succeeded ${control} times`);
  const before = counts();
  const probes: Array<Awaited<ReturnType<typeof attempt>>> = [];
  for (const actor of ['u-t2', 'u-org2']) {
    probes.push(
      ...(await battery(
        actor,
        actor === 'u-t2' ? 'tenant-2' : TENANT,
        `x-${actor}`,
      )),
    );
    const list: any = await s.incidents.list(as(actor), { limit: 100 });
    if (list.data.length > 0)
      violations.push(`${actor}: incident list not empty`);
  }
  const reached = probes.filter((p) => p.ok).length;
  if (reached > 0)
    violations.push(`${reached} foreign-actor operation(s) succeeded`);
  if (counts().join() !== before.join())
    violations.push('a foreign-actor operation changed the ledgers');
  for (const probe of probes) {
    const body =
      !probe.ok && probe.error instanceof HttpException
        ? JSON.stringify(probe.error.getResponse())
        : '';
    if (/learner-|veh-1|trip-1|guardian-|idor-|route-1|org-1/.test(body)) {
      violations.push(`an answer leaked an identifier: ${body}`);
    }
  }
  return violations;
}

// ====================================================================== tests

describe('BPA-TRANSPORT D5 [PENDING MIGRATION — NOT DEPLOYED: transport_route_versions] [PENDING MIGRATION — NOT DEPLOYED: transport_vehicle_evidence] [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments] [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignment_intents] [PENDING MIGRATION — NOT DEPLOYED: transport_handover_authorities] [PENDING MIGRATION — NOT DEPLOYED: transport_custody_events] [PENDING MIGRATION — NOT DEPLOYED: transport_incidents] [PENDING MIGRATION — NOT DEPLOYED: transport_incident_escalations]', () => {
  let signalLog: jest.SpyInstance;
  beforeAll(() => {
    // The 200-way races and the replay storm emit thousands of structured signal
    // lines; the scenarios assert on recorded state, never on log output.
    signalLog = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);
  });
  afterAll(() => {
    signalLog.mockRestore();
  });

  it('BP-TRANSPORT-ALIGHT-AC-001: boarded flag or phone number cannot authorize release; replay idempotent; uncertainty visible', async () => {
    const baseline = await custodyAdversaries();
    expect(baseline.violations).toEqual([]);
    // Every unverified release was refused with a typed reason, never a 500.
    const attacks = baseline.notes.attacks as Array<{
      ok: boolean;
      code: string;
    }>;
    expect(attacks.every((a) => !a.ok)).toBe(true);
    expect(attacks.map((a) => a.code)).toEqual([
      'TRANSPORT.HANDOVER.UNVERIFIED',
      'TRANSPORT.HANDOVER.UNVERIFIED',
      'TRANSPORT.HANDOVER.UNVERIFIED',
      'TRANSPORT.HANDOVER.UNVERIFIED',
      'TRANSPORT.HANDOVER.UNVERIFIED',
    ]);
    expect((baseline.notes.revoked as { code: string }).code).toBe(
      'TRANSPORT.AUTHORITY.STALE',
    );

    // Replay is idempotent: the same verified release, many times, one transition.
    const s = seedWorld();
    await board(s, learnerId(1), 'b1');
    const first = await alight(s, learnerId(1), 'rel-1', {
      recipient_ref: 'guardian-1',
      verification_ref: 'id',
    });
    const replays = await Promise.all(
      [1, 2, 3, 4, 5].map((n) =>
        alight(s, learnerId(1), n % 2 ? 'rel-1' : `rel-${n}`, {
          recipient_ref: 'guardian-1',
          verification_ref: 'id',
        }),
      ),
    );
    expect(first.ok).toBe(true);
    expect(replays.every((r) => r.ok && r.value.duplicate)).toBe(true);
    expect(
      s.world
        .all('transport_custody_events')
        .filter((e) => e.kind === 'alighted'),
    ).toHaveLength(1);

    // The interleaving the single-threaded scenarios above cannot show: a verified
    // release and an uncertain report racing for one boarded learner (in either
    // order). One custody change each; the uncertain report is never buried
    // under a release and a release never lands over an uncertain handover.
    const raced = await crossKindRaces();
    expect(raced.violations).toEqual([]);
    expect(raced.kinds).toEqual([
      ['alighted', 'boarded'],
      ['boarded', 'uncertain'],
    ]);
    const { r1, u1, u2, r2 } = raced.outcomes;
    // Learner 1: the release won and the late uncertain report is simply told
    // the one recorded transition (no second custody change, no 500).
    expect(r1.value).toMatchObject({ duplicate: false, state: 'alighted' });
    expect(u1.value).toMatchObject({ duplicate: true, state: 'alighted' });
    // Learner 2: the uncertain handover won and stays open for a human; the
    // late release is refused exactly as if it had arrived second in time.
    expect(u2.value).toMatchObject({ duplicate: false, state: 'uncertain' });
    expect(r2).toMatchObject({
      ok: false,
      code: 'TRANSPORT.HANDOVER.UNCERTAIN_OPEN',
    });
    // Control: without the database serialising the two writers the same race
    // buries the uncertain report - this scenario really detects that failure.
    const unserialised = await crossKindRaces(false);
    expect(unserialised.violations.join(' ')).toContain(
      'released although a handover is uncertain',
    );

    // Mutants must be caught: (1) the boarded flag alone authorizes release,
    // (2) a phone number authorizes, (3) a retry clears an uncertain handover.
    const authorizeOnBoarded = (input: Row) =>
      input.state === 'boarded'
        ? { outcome: 'alight', custodyChange: true }
        : real('evaluateAlighting')(input);
    const authorizeOnPhone = (input: Row) =>
      input.recipient.phoneNumber && input.state === 'boarded'
        ? { outcome: 'alight', custodyChange: true }
        : real('evaluateAlighting')(input);
    const retryClears = (input: Row) =>
      input.state === 'uncertain' && input.outcome === 'confirmed'
        ? { outcome: 'alight', custodyChange: true }
        : real('evaluateAlighting')(input);
    for (const mutant of [authorizeOnBoarded, authorizeOnPhone, retryClears]) {
      const broken = await withMutant('evaluateAlighting', mutant, () =>
        custodyAdversaries({ triggers: false }),
      );
      expect(broken.violations.length).toBeGreaterThan(0);
    }
  });

  it('BP-TRANSPORT-ASSIGN-AC-001: competing assignments respect capacity; guardian needs custody and consent', async () => {
    const race = async (free: number, ways: number, runs: number) => {
      const stats = {
        overbooked: 0,
        winners: 0,
        domainRefusals: 0,
        other: [] as string[],
        retries: 0,
      };
      for (let run = 0; run < runs; run += 1) {
        const s = seedWorld({ capacity: 20, learners: 20 - free });
        const candidates = Array.from(
          { length: ways },
          (_, i) => `racer-${run}-${i}`,
        );
        for (const id of candidates)
          s.world.insert('students', {
            id,
            tenant_id: TENANT,
            organization_id: ORG,
            deleted_at: null,
          });
        const results = await Promise.all(
          candidates.map((id, i) =>
            attempt(() =>
              s.assignments.assignLearnerToTrip(
                {
                  tenantId: TENANT,
                  tripId: TRIP,
                  studentId: id,
                  consentRef: 'consent',
                  intentId: `intent-${run}-${i}`,
                },
                'u-officer',
              ),
            ),
          ),
        );
        const seats = s.world
          .all('transport_trip_assignments')
          .filter((a) => a.trip_id === TRIP && a.status === 'assigned').length;
        if (seats > 20) stats.overbooked += 1;
        stats.winners += results.filter((r) => r.ok).length;
        for (const r of results) {
          if (r.ok) continue;
          if (
            [
              'TRANSPORT.CAPACITY.EXCEEDED',
              'TRANSPORT.INTENT.CONFLICT',
            ].includes(r.code)
          )
            stats.domainRefusals += 1;
          else if (
            r.error instanceof HttpException &&
            r.error.getStatus() === 409
          )
            stats.domainRefusals += 1;
          else stats.other.push(r.code);
        }
        stats.retries += s.world.retries;
      }
      return stats;
    };
    // 200-way race for the last seat, repeated: never overbooked, exactly one
    // winner, every loser a domain 409 (never an HTTP 500).
    const last = await race(1, 200, 12);
    expect(last).toMatchObject({ overbooked: 0, winners: 12, other: [] });
    expect(last.domainRefusals).toBe(12 * 199);
    expect(last.retries).toBeGreaterThan(0); // the serialization conflicts really happened
    // Three free seats: still bounded by capacity and by the retry budget.
    const few = await race(3, 60, 6);
    expect(few).toMatchObject({ overbooked: 0, other: [] });
    expect(few.winners).toBeLessThanOrEqual(6 * 3);
    expect(few.winners).toBeGreaterThan(0);

    // A losing racer's answer carries no other learner's data.
    const s = seedWorld({ capacity: 3, learners: 3 });
    s.world.insert('students', {
      id: 'late',
      tenant_id: TENANT,
      organization_id: ORG,
      deleted_at: null,
    });
    const loser = await attempt(() =>
      s.assignments.assignLearnerToTrip(
        {
          tenantId: TENANT,
          tripId: TRIP,
          studentId: 'late',
          consentRef: 'c',
          intentId: 'i-late',
        },
        'u-officer',
      ),
    );
    expect(loser.ok).toBe(false);
    for (const n of [1, 2, 3])
      expect(
        JSON.stringify(
          !loser.ok && loser.error instanceof HttpException
            ? loser.error.getResponse()
            : loser,
        ),
      ).not.toContain(learnerId(n));

    // Guardian adversaries: no path, no custody, no authority, no consent, all refused.
    const g = seedWorld({ capacity: 10, learners: 0 });
    g.world.insert('students', {
      id: 'child',
      tenant_id: TENANT,
      organization_id: ORG,
      deleted_at: null,
    });
    g.world.insert('guardians', {
      id: 'guardian-row',
      tenant_id: TENANT,
      user_id: 'u-parent',
    });
    const asParent = (extra: Row = {}, n = 1) =>
      attempt(() =>
        g.assignments.assignLearnerToTrip(
          {
            tenantId: TENANT,
            tripId: TRIP,
            studentId: 'child',
            consentRef: 'consent',
            intentId: `gi-${n}`,
            ...extra,
          },
          'u-parent',
        ),
      );
    const settings = g.world.all('tenant_settings')[0].settings;
    const refusals = [await asParent()];
    settings.guardian_assignment_enabled = true;
    refusals.push(await asParent({}, 2));
    g.world.insert('student_guardians', {
      tenant_id: TENANT,
      student_id: 'child',
      guardian_id: 'guardian-row',
    });
    refusals.push(await asParent({}, 3));
    g.world.insert('transport_handover_authorities', {
      tenant_id: TENANT,
      organization_id: ORG,
      student_id: 'child',
      recipient_ref: 'guardian-row',
      valid_from: PAST,
      valid_to: FUTURE,
      revoked_at: null,
    });
    refusals.push(await asParent({ consentRef: '' }, 4));
    expect(
      refusals.every((r) => !r.ok && r.code === 'TRANSPORT.CONSENT.REQUIRED'),
    ).toBe(true);
    expect(g.world.all('transport_trip_assignments')).toHaveLength(0);
    expect((await asParent({}, 5)).ok).toBe(true);
    // The guardian's authority is judged by the ONE window rule: revoked, lapsed
    // and not-yet-valid authorities grant nothing, however much history precedes.
    const windowed = async (override: Row) => {
      const w = seedWorld({ capacity: 10, learners: 0 });
      w.world.insert('students', {
        id: 'child',
        tenant_id: TENANT,
        organization_id: ORG,
        deleted_at: null,
      });
      w.world.insert('guardians', {
        id: 'guardian-row',
        tenant_id: TENANT,
        user_id: 'u-parent',
      });
      w.world.all('tenant_settings')[0].settings.guardian_assignment_enabled =
        true;
      w.world.insert('student_guardians', {
        tenant_id: TENANT,
        student_id: 'child',
        guardian_id: 'guardian-row',
      });
      for (let n = 0; n < 60; n += 1)
        w.world.insert('transport_handover_authorities', {
          tenant_id: TENANT,
          organization_id: ORG,
          student_id: 'child',
          recipient_ref: 'guardian-row',
          valid_from: new Date(PAST.getTime() - (n + 2) * 86_400_000),
          valid_to: PAST,
          revoked_at: null,
        });
      w.world.insert('transport_handover_authorities', {
        tenant_id: TENANT,
        organization_id: ORG,
        student_id: 'child',
        recipient_ref: 'guardian-row',
        valid_from: PAST,
        valid_to: FUTURE,
        revoked_at: null,
        ...override,
      });
      const outcome = await attempt(() =>
        w.assignments.assignLearnerToTrip(
          {
            tenantId: TENANT,
            tripId: TRIP,
            studentId: 'child',
            consentRef: 'consent',
            intentId: 'window',
          },
          'u-parent',
        ),
      );
      return { outcome, seats: w.world.all('transport_trip_assignments') };
    };
    for (const [label, override] of [
      ['revoked', { revoked_at: new Date() }],
      [
        'lapsed',
        { valid_from: new Date(PAST.getTime() - 9e8), valid_to: PAST },
      ],
      [
        'future-dated',
        { valid_from: FUTURE, valid_to: new Date(FUTURE.getTime() + 9e8) },
      ],
    ] as Array<[string, Row]>) {
      const refused = await windowed(override);
      expect([
        label,
        !refused.outcome.ok ? refused.outcome.code : undefined,
      ]).toEqual([label, 'TRANSPORT.CONSENT.REQUIRED']);
      expect(refused.seats).toHaveLength(0);
    }
    // ... and a CURRENT authority behind sixty lapsed ones is still found.
    const current = await windowed({});
    expect(current.outcome.ok).toBe(true);
    expect(current.seats).toHaveLength(1);

    // A replay is answered only AFTER authorization (FR-004): a guardian with no
    // custody who names a learner that already holds a seat - even under that
    // seat's own intent id - is refused and never shown the assignment.
    const probeAlreadyAssigned = async () => {
      const p = seedWorld({ capacity: 10, learners: 1 });
      p.world.insert('guardians', {
        id: 'guardian-row',
        tenant_id: TENANT,
        user_id: 'u-parent',
      });
      p.world.all('tenant_settings')[0].settings.guardian_assignment_enabled =
        true;
      return attempt(() =>
        p.assignments.assignLearnerToTrip(
          {
            tenantId: TENANT,
            tripId: TRIP,
            studentId: learnerId(1),
            consentRef: 'c', // the seeded receipt's consent: a true replay
            intentId: 'seed-intent-1',
          },
          'u-parent',
        ),
      );
    };
    const probed = await probeAlreadyAssigned();
    expect(probed).toMatchObject({
      ok: false,
      code: 'TRANSPORT.CONSENT.REQUIRED',
    });
    expect(
      JSON.stringify(
        !probed.ok && probed.error instanceof HttpException
          ? probed.error.getResponse()
          : probed,
      ),
    ).not.toContain('transport_trip_assignments-');
    // Mutant: answering the replay BEFORE the guardian is authorized leaks it.
    const replayFirst = (input: Row) =>
      input.alreadyAssigned
        ? { outcome: 'already_assigned' }
        : real('evaluateAssignment')(input);
    expect(
      (
        await withMutant(
          'evaluateAssignment',
          replayFirst,
          probeAlreadyAssigned,
        )
      ).ok,
    ).toBe(true);

    // A learner who withdraws keeps no seat: the cascade ends it (history is
    // retained), capacity is regained and the manifest lists only live learners.
    const w = seedWorld({ capacity: 3, learners: 3 });
    w.world.insert('students', {
      id: 'waiting',
      tenant_id: TENANT,
      organization_id: ORG,
      deleted_at: null,
    });
    const seatFor = (student: string, n: number) =>
      attempt(() =>
        w.assignments.assignLearnerToTrip(
          {
            tenantId: TENANT,
            tripId: TRIP,
            studentId: student,
            consentRef: 'c',
            intentId: `waiting-${n}`,
          },
          'u-officer',
        ),
      );
    expect(await seatFor('waiting', 1)).toMatchObject({
      ok: false,
      code: 'TRANSPORT.CAPACITY.EXCEEDED',
    });
    w.world.all('students').find((r) => r.id === learnerId(1))!.deleted_at =
      new Date();
    expect(
      await endLearnerTripAssignments(
        w.world.prisma,
        TENANT,
        learnerId(1),
        new Date(),
      ),
    ).toBe(1);
    expect((await seatFor('waiting', 2)).ok).toBe(true);
    const retained = w.world
      .all('transport_trip_assignments')
      .find((a) => a.student_id === learnerId(1))!;
    expect(retained).toMatchObject({ status: 'ended' });
    expect(retained.ended_at).toBeInstanceOf(Date);
    const roster = await w.trips.getManifest(as('u-officer'), TRIP);
    expect(roster.learners.map((l: Row) => l.studentId).sort()).toEqual(
      [learnerId(2), learnerId(3), 'waiting'].sort(),
    );

    // An officer ends a seat on purpose and can seat the learner again.
    const second = w.world
      .all('transport_trip_assignments')
      .find((a) => a.student_id === learnerId(2))!;
    expect(
      await w.assignments.endTripAssignment(second.id, TENANT, 'u-officer'),
    ).toMatchObject({ ended: true, assignment: { status: 'ended' } });
    expect(await seatFor(learnerId(2), 3)).toMatchObject({
      ok: true,
      value: { replayed: false },
    });
    expect(
      w.world
        .all('transport_trip_assignments')
        .filter((a) => a.student_id === learnerId(2)),
    ).toHaveLength(1);

    // Other tenants, other schools and unknown trips reveal nothing.
    const foreign = await attempt(() =>
      g.assignments.assignLearnerToTrip(
        {
          tenantId: 'tenant-2',
          tripId: TRIP,
          studentId: 'child',
          consentRef: 'c',
          intentId: 'x',
        },
        'u-officer',
      ),
    );
    expect(foreign).toMatchObject({ ok: false });

    // Mutants must be caught: an off-by-one capacity check overbooks a
    // sequential fill, and a guardian check that skips consent assigns.
    const fillSequentially = async () => {
      const f = seedWorld({ capacity: 3, learners: 0 });
      for (let n = 0; n < 5; n += 1) {
        f.world.insert('students', {
          id: `fill-${n}`,
          tenant_id: TENANT,
          organization_id: ORG,
          deleted_at: null,
        });
        await attempt(() =>
          f.assignments.assignLearnerToTrip(
            {
              tenantId: TENANT,
              tripId: TRIP,
              studentId: `fill-${n}`,
              consentRef: 'c',
              intentId: `fi-${n}`,
            },
            'u-officer',
          ),
        );
      }
      return f.world.all('transport_trip_assignments').length;
    };
    expect(await fillSequentially()).toBe(3);
    // (The policy calls evaluateCapacity through a local binding, so the
    // mutant targets evaluateAssignment, the export the service really uses.)
    const offByOne = (input: Row) =>
      real('evaluateAssignment')({
        ...input,
        capacity: {
          ...input.capacity,
          seatsInUse: Math.max(0, input.capacity.seatsInUse - 1),
        },
      });
    expect(
      await withMutant('evaluateAssignment', offByOne, fillSequentially),
    ).toBeGreaterThan(3);
    const skipConsent = (input: Row) =>
      real('evaluateAssignment')({
        ...input,
        consentRef: 'forged',
        actor:
          input.actor.kind === 'guardian' ? { kind: 'officer' } : input.actor,
      });
    const mutantGuardian = await withMutant(
      'evaluateAssignment',
      skipConsent,
      async () => {
        const m = seedWorld({ capacity: 10, learners: 0 });
        m.world.insert('students', {
          id: 'child',
          tenant_id: TENANT,
          organization_id: ORG,
          deleted_at: null,
        });
        m.world.insert('guardians', {
          id: 'guardian-row',
          tenant_id: TENANT,
          user_id: 'u-parent',
        });
        return attempt(() =>
          m.assignments.assignLearnerToTrip(
            {
              tenantId: TENANT,
              tripId: TRIP,
              studentId: 'child',
              consentRef: '',
              intentId: 'm1',
            },
            'u-parent',
          ),
        );
      },
    );
    expect(mutantGuardian.ok).toBe(true);
  });

  it('BP-TRANSPORT-BOARD-AC-001: assignment is not boarding; duplicate, wrong-trip and stale authority reconcile', async () => {
    const scenario = async () => {
      const s = seedWorld({ learners: 3 });
      const violations: string[] = [];
      // A second trip: learner 1 is NOT assigned there.
      s.world.insert('transport_trips', {
        id: 'trip-2',
        tenant_id: TENANT,
        vehicle_id: 'veh-1',
        route_id: 'route-1',
        route_version_id: 'rv-1',
        trip_date: new Date('2026-10-12'),
      });
      const wrong = await board(s, learnerId(1), 'w1', 'u-officer', 'trip-2');
      if (wrong.ok) violations.push('wrong-trip scan was recorded');
      else if (wrong.code !== 'TRANSPORT.TRIP.WRONG')
        violations.push(`wrong-trip scan answered ${wrong.code}`);
      // Duplicates under many client ids: one boarding.
      const dupes = await Promise.all(
        ['d1', 'd2', 'd3', 'd4'].map((id) => board(s, learnerId(1), id)),
      );
      if (dupes.some((d) => !d.ok))
        violations.push(
          'a duplicate scan was refused instead of returning the record',
        );
      const boardedRows = s.world
        .all('transport_custody_events')
        .filter((e) => e.kind === 'boarded' && e.student_id === learnerId(1));
      if (boardedRows.length !== 1)
        violations.push(
          `${boardedRows.length} boarding events for one learner`,
        );
      // Stale authority refuses learner 2.
      s.world
        .all('transport_handover_authorities')
        .find((a) => a.student_id === learnerId(2))!.valid_to = PAST;
      const stale = await board(s, learnerId(2), 's1');
      if (stale.ok) violations.push('stale authority was recorded');
      // An assignment alone is not boarding.
      const manifest = await s.trips.getManifest(as('u-officer'), TRIP);
      const three = manifest.learners.find(
        (l: Row) => l.studentId === learnerId(3),
      );
      if (three?.state !== 'assigned')
        violations.push(`unscanned learner shown as ${three?.state}`);
      // The missing capture is not the headcount and never reads "all aboard".
      if (
        manifest.progressText !== '1 of 3 learners recorded' ||
        !manifest.physicalHeadcountRequired
      )
        violations.push('headcount rule broken');
      if (policy.containsAssuranceClaim(manifest.progressText))
        violations.push('assurance claim in progress text');
      // Reordered offline captures: an older capture arriving after a newer one is still one event.
      await board(s, learnerId(3), 'late', 'u-officer');
      const early = await attempt(() =>
        s.trips.recordBoarding(as('u-officer'), TRIP, {
          event_id: 'early',
          student_id: learnerId(3),
          captured_at: '2026-10-12T05:00:00.000Z',
        }),
      );
      if (!early.ok || !early.value.duplicate)
        violations.push('reordered capture created a second boarding');
      violations.push(...custodyViolations(s.world));
      return violations;
    };
    expect(await scenario()).toEqual([]);

    // Mutants must be caught: a wrong-trip scan that records, an assignment
    // that reads as boarded, and a boarding that ignores stale authority.
    const recordsWrongTrip = (input: Row) =>
      input.state === 'unassigned'
        ? { outcome: 'record', headcountPromptRequired: true }
        : real('reconcileBoardingCapture')(input);
    const assignmentIsBoarding = (input: Row) =>
      real('deriveCustodyState')(input) === 'assigned'
        ? 'boarded'
        : real('deriveCustodyState')(input);
    const ignoresStale = (input: Row) =>
      input.state === 'assigned'
        ? { outcome: 'record', headcountPromptRequired: true }
        : real('reconcileBoardingCapture')(input);
    expect(
      (await withMutant('reconcileBoardingCapture', recordsWrongTrip, scenario))
        .length,
    ).toBeGreaterThan(0);
    expect(
      (await withMutant('deriveCustodyState', assignmentIsBoarding, scenario))
        .length,
    ).toBeGreaterThan(0);
    expect(
      (await withMutant('reconcileBoardingCapture', ignoresStale, scenario))
        .length,
    ).toBeGreaterThan(0);
  });

  it('BP-TRANSPORT-CHILD-CUSTODY-AC-001: custody changes only against current assignment and authority; outage shows manual procedure', async () => {
    const scenario = async () => {
      const s = seedWorld({ learners: 3 });
      const violations: string[] = [];
      // Outage mid-run: the write is NOT confirmed, the manual procedure is
      // shown, nothing is stored, and the queued capture replays to one event.
      s.world.failNext(
        'transport_custody_events.create',
        new Prisma.PrismaClientKnownRequestError(
          "Can't reach database server",
          { code: 'P1001', clientVersion: 'test' },
        ),
      );
      const outage = await board(s, learnerId(1), 'q1');
      if (outage.ok || outage.code !== 'TRANSPORT.OUTAGE.MANUAL_PROCEDURE')
        violations.push(
          `outage answered ${outage.ok ? 'success' : outage.code}`,
        );
      else if ((outage.error as HttpException).getStatus() !== 503)
        violations.push('outage was not a 503');
      if (s.world.all('transport_custody_events').length !== 0)
        violations.push('a phantom event survived the outage');
      const replayed = await Promise.all([
        board(s, learnerId(1), 'q1'),
        board(s, learnerId(1), 'q1'),
      ]);
      if (replayed.some((r) => !r.ok))
        violations.push('replay after the outage failed');
      // A revoked permission is refused at the stop; an ended assignment changes nothing.
      s.world
        .all('transport_handover_authorities')
        .find((a) => a.student_id === learnerId(1))!.revoked_at = new Date();
      const revoked = await alight(s, learnerId(1), 'r1', {
        recipient_ref: 'guardian-1',
        verification_ref: 'id',
      });
      if (revoked.ok)
        violations.push('release accepted on a revoked authority');
      s.world
        .all('transport_trip_assignments')
        .find((a) => a.student_id === learnerId(2))!.status = 'ended';
      const ended = await board(s, learnerId(2), 'e1');
      if (ended.ok) violations.push('boarding accepted on an ended assignment');
      violations.push(...custodyViolations(s.world));
      violations.push(...(await foreignActorProbes(s)));
      return violations;
    };
    expect(await scenario()).toEqual([]);

    // A seat cannot be ended while the learner is on board, and an ended seat
    // can no longer board anyone: the current assignment holds for the whole
    // custody window (FR-007).
    const e = seedWorld({ learners: 2 });
    const seatOf = (n: number) =>
      e.world
        .all('transport_trip_assignments')
        .find((a) => a.student_id === learnerId(n))!;
    await board(e, learnerId(1), 'end-b1');
    const onBoard = await attempt(() =>
      e.assignments.endTripAssignment(seatOf(1).id, TENANT, 'u-officer'),
    );
    expect(onBoard).toMatchObject({
      ok: false,
      code: 'TRANSPORT.CUSTODY.OPEN',
    });
    expect(seatOf(1).status).toBe('assigned');
    await alight(e, learnerId(1), 'end-a1', {
      recipient_ref: 'guardian-1',
      verification_ref: 'id',
    });
    expect(
      (
        await attempt(() =>
          e.assignments.endTripAssignment(seatOf(1).id, TENANT, 'u-officer'),
        )
      ).ok,
    ).toBe(true);
    await e.assignments.endTripAssignment(seatOf(2).id, TENANT, 'u-officer');
    expect(await board(e, learnerId(2), 'end-b2')).toMatchObject({
      ok: false,
      code: 'TRANSPORT.TRIP.WRONG',
    });
    expect(custodyViolations(e.world)).toEqual([]);

    // A client uuid another tenant already used neither collides nor answers
    // differently: both tenants record the same event id independently.
    const t = seedWorld({ learners: 1 });
    t.world.tables.profiles.push({ id: 'u-t2', tenant_id: 'tenant-2' });
    t.world.insert('user_roles', {
      user_id: 'u-t2',
      tenant_id: 'tenant-2',
      role: 'transport_officer',
      organization_id: 'org-9',
    });
    t.world.insert('transport_vehicles', {
      id: 'veh-t2',
      tenant_id: 'tenant-2',
      organization_id: 'org-9',
      capacity: 30,
    });
    t.world.insert('transport_trips', {
      id: 'trip-t2',
      tenant_id: 'tenant-2',
      vehicle_id: 'veh-t2',
      route_id: null,
      route_version_id: 'rv-t2',
      trip_date: new Date('2026-10-12'),
    });
    t.world.insert('students', {
      id: 'learner-t2',
      tenant_id: 'tenant-2',
      organization_id: 'org-9',
      deleted_at: null,
    });
    t.world.insert('transport_trip_assignments', {
      tenant_id: 'tenant-2',
      organization_id: 'org-9',
      trip_id: 'trip-t2',
      student_id: 'learner-t2',
      status: 'assigned',
      intent_id: 'i-t2',
      consent_ref: 'c',
    });
    t.world.insert('transport_handover_authorities', {
      tenant_id: 'tenant-2',
      organization_id: 'org-9',
      student_id: 'learner-t2',
      recipient_ref: 'g-t2',
      valid_from: PAST,
      valid_to: FUTURE,
      revoked_at: null,
    });
    const mine = await board(t, learnerId(1), 'shared-uuid');
    const theirs = await board(
      t,
      'learner-t2',
      'shared-uuid',
      'u-t2',
      'trip-t2',
    );
    expect(mine.ok && theirs.ok).toBe(true);
    expect(
      t.world
        .all('transport_custody_events')
        .filter((ev) => ev.id === 'shared-uuid')
        .map((ev) => ev.tenant_id)
        .sort(),
    ).toEqual(['tenant-1', 'tenant-2']);
    expect(JSON.stringify(mine.ok ? mine.value : mine)).not.toContain(
      'tenant-2',
    );
    expect(JSON.stringify(theirs.ok ? theirs.value : theirs)).not.toContain(
      learnerId(1),
    );

    // A revoked-permission check that ignores revocation must be caught.
    const ignoresRevocation = (input: Row) =>
      real('evaluateAlighting')({
        ...input,
        authorities: input.authorities.map((a: Row) => ({
          ...a,
          revokedAt: null,
        })),
      });
    expect(
      (await withMutant('evaluateAlighting', ignoresRevocation, scenario))
        .length,
    ).toBeGreaterThan(0);

    // Denial proof: every route of the transport module (old and new) is
    // refused by the release containment in a production-like runtime, and
    // none is marked as a readiness probe that would bypass it.
    const controllers: Array<new (...args: any[]) => unknown> =
      Reflect.getMetadata('controllers', TransportModule);
    const routes: Array<{ ctrl: any; handler: any; path: string }> = [];
    for (const ctrl of controllers) {
      const prefix = Reflect.getMetadata('path', ctrl);
      for (const name of Object.getOwnPropertyNames(ctrl.prototype)) {
        const handler = ctrl.prototype[name];
        const sub =
          typeof handler === 'function'
            ? Reflect.getMetadata('path', handler)
            : undefined;
        if (sub !== undefined)
          routes.push({ ctrl, handler, path: `${prefix}/${sub}` });
      }
    }
    const paths = routes.map((r) => r.path).join(' ');
    for (const needle of [
      'boardings',
      'alightings',
      'manifest',
      'resolutions',
      'incidents',
      'escalations',
      'publish',
      'versions',
    ]) {
      expect(paths).toContain(needle);
    }
    expect(routes.length).toBeGreaterThan(40);
    const guard = new ReleaseAdmissionGuard(new Reflector());
    const context = (r: { ctrl: any; handler: any }) =>
      new ExecutionContextHost([], r.ctrl, r.handler);
    const env = { NODE_ENV: process.env.NODE_ENV, VERCEL: process.env.VERCEL };
    try {
      process.env.NODE_ENV = 'production';
      for (const route of routes) {
        let denied: unknown;
        try {
          guard.canActivate(context(route));
        } catch (error) {
          denied = error;
        }
        expect(denied).toBeInstanceOf(ServiceUnavailableException);
        expect(((denied as HttpException).getResponse() as Row).code).toBe(
          'RELEASE_AUTHORITY_UNAVAILABLE',
        );
      }
      process.env.NODE_ENV = 'test';
      expect(guard.canActivate(context(routes[0]))).toBe(true);
    } finally {
      process.env.NODE_ENV = env.NODE_ENV;
      if (env.VERCEL === undefined) delete process.env.VERCEL;
    }
  });

  it('BP-TRANSPORT-INCIDENT-AC-001: report is not a finding; no automatic police contact; outage keeps physical process', async () => {
    // Runtime tripwire: no outbound call by any incident operation (SC-005).
    // Inert stubs: a stray call is recorded (and fails the assertion cleanly)
    // without an unhandled rejection that would kill the Jest worker.
    const inertRequest = () =>
      ({
        on: () => undefined,
        end: () => undefined,
        write: () => undefined,
      }) as never;
    const spies = [
      jest.spyOn(globalThis, 'fetch').mockResolvedValue({} as Response),
      jest.spyOn(http, 'request').mockImplementation(inertRequest),
      jest.spyOn(https, 'request').mockImplementation(inertRequest),
    ];
    const scenario = async () => {
      const s = seedWorld({ learners: 2 });
      const violations: string[] = [];
      const record = (id: string, extra: Row = {}, user = 'u-driver') =>
        attempt(() =>
          s.incidents.record(as(user), {
            id,
            trip_id: TRIP,
            kind: 'medical',
            summary: 'Child unwell',
            captured_at: AT,
            location_present: true,
            stop_label: 'Main gate',
            student_id: learnerId(1),
            ...extra,
          }),
        );
      const first = await record('inc-1');
      if (!first.ok) return [`record failed: ${first.code}`];
      const view = first.value.incident;
      if (
        view.recordKind !== 'report' ||
        view.isFinding !== false ||
        view.safetyStatus !== 'unconfirmed' ||
        view.outboundContact !== 'never'
      )
        violations.push('report classification broken');
      const stored = s.world.all('transport_incidents')[0];
      if (
        Object.keys(stored).some((k) =>
          /finding|outbound|police|notify|contact/i.test(k),
        )
      )
        violations.push('incident row carries a finding/outbound column');
      if (policy.findForbiddenFields(view).length > 0)
        violations.push('incident view carries forbidden fields');
      // No-location report: stored without a label.
      await record('inc-2', { location_present: false });
      if (
        s.world.all('transport_incidents').find((i) => i.id === 'inc-2')
          ?.stop_label !== null
      )
        violations.push('label kept without a captured location');
      // Escalation is a separate, human act; the recorder cannot do it alone, a driver cannot at all.
      for (const user of ['u-driver']) {
        const refused = await attempt(() =>
          s.incidents.escalate(as(user), 'inc-1', {
            intent_id: 'e1',
            authority_class: 'emergency_services',
            reason: 'r',
          }),
        );
        if (refused.ok) violations.push(`${user} escalated`);
      }
      await record('inc-3', {}, 'u-officer');
      const alone = await attempt(() =>
        s.incidents.escalate(as('u-officer'), 'inc-3', {
          intent_id: 'e2',
          authority_class: 'school_leadership',
          reason: 'r',
        }),
      );
      if (alone.ok) violations.push('the recorder escalated alone');
      const done = await attempt(() =>
        s.incidents.escalate(as('u-officer-2'), 'inc-1', {
          intent_id: 'e3',
          authority_class: 'emergency_services',
          reason: 'busy road',
        }),
      );
      const again = await attempt(() =>
        s.incidents.escalate(as('u-officer-2'), 'inc-1', {
          intent_id: 'e4',
          authority_class: 'emergency_services',
          reason: 'again',
        }),
      );
      if (
        !done.ok ||
        !again.ok ||
        !again.value.duplicate ||
        s.world.all('transport_incident_escalations').length !== 1
      )
        violations.push('escalation not idempotent');
      if (!done.ok || done.value.outboundContact !== 'never')
        violations.push('escalation reports outbound contact');
      // Outage: physical process shown, nothing stored, replay creates one report.
      s.world.failNext(
        'transport_incidents.create',
        new Prisma.PrismaClientKnownRequestError(
          "Can't reach database server",
          { code: 'P1001', clientVersion: 'test' },
        ),
      );
      const outage = await record('inc-4');
      const body = !outage.ok
        ? ((outage.error as HttpException).getResponse() as Row)
        : {};
      if (
        outage.ok ||
        body.code !== 'TRANSPORT.OUTAGE.MANUAL_PROCEDURE' ||
        body.message !== policy.TRANSPORT_COPY.emergencyProcess
      )
        violations.push('outage did not keep the physical process');
      if (s.world.all('transport_incidents').some((i) => i.id === 'inc-4'))
        violations.push('phantom incident after outage');
      await Promise.all([record('inc-4'), record('inc-4')]);
      if (
        s.world.all('transport_incidents').filter((i) => i.id === 'inc-4')
          .length !== 1
      )
        violations.push('replay after outage not idempotent');
      // The list never carries incident text.
      const list = await s.incidents.list(as('u-officer'), { limit: 100 });
      if (JSON.stringify(list).includes('Child unwell'))
        violations.push('incident text leaked into the list');
      return violations;
    };
    try {
      expect(await scenario()).toEqual([]);
      for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    } finally {
      spies.forEach((spy) => spy.mockRestore());
    }

    // Static tripwire: no outbound client, mail, SMS or push dependency exists
    // anywhere in the transport module or the policy helper. The runtime spies
    // above prove the exercised paths; this sweep covers the unexercised ones.
    // INV-VERIFY-024-CLASS: sweeps every non-spec transport source file because an outbound client can hide in a branch no scenario reaches
    const sources = [
      ...sourceFiles(join(__dirname, '..', 'transport')),
      join(__dirname, 'graph-transport-policy-helper.ts'),
    ];
    expect(sources.length).toBeGreaterThan(30);
    for (const file of sources) {
      const text = readFileSync(file, 'utf8');
      for (const pattern of OUTBOUND_PATTERNS) {
        expect({
          file: file.split('/src/')[1],
          pattern: String(pattern),
          hit: pattern.test(text),
        }).toMatchObject({ hit: false });
      }
    }

    // Mutants must be caught: a "finding", and an automatic police contact.
    const findingMutant = (input: Row) => ({
      ...real('classifyIncident')(input),
      isFinding: true,
    });
    const policeMutant = (input: Row) => ({
      ...real('classifyIncident')(input),
      outboundContact: 'police',
    });
    expect(
      (await withMutant('classifyIncident', findingMutant, scenario)).length,
    ).toBeGreaterThan(0);
    expect(
      (await withMutant('classifyIncident', policeMutant, scenario)).length,
    ).toBeGreaterThan(0);
  });

  it('BP-TRANSPORT-ROUTE-AC-001: draft reveals no learner locations; versions preserve assigned-trip history', async () => {
    const ADDRESS = '12 Acacia Road, behind the chemist';
    const scenario = async () => {
      const s = seedWorld({ learners: 2, routeVersion: false });
      const violations: string[] = [];
      s.world.insert('route_stops', {
        id: 'st-1',
        route_id: 'route-1',
        stop_name: 'Main gate',
        stop_order: 1,
        pickup_time: new Date('1970-01-01T06:40:00Z'),
        dropoff_time: new Date('1970-01-01T14:55:00Z'),
        location_description: ADDRESS,
      });
      s.world.insert('route_stops', {
        id: 'st-2',
        route_id: 'route-1',
        stop_name: 'Market',
        stop_order: 2,
        pickup_time: null,
        dropoff_time: null,
        location_description: null,
      });
      // The draft reveals no learner and no address, and enrolls no rider.
      const draft: any = await s.routes.findRouteById(
        'route-1',
        TENANT,
        true,
        'u-officer',
      );
      if (draft.publication.state !== 'draft' || draft.transport_assignments)
        violations.push('draft route exposed a roster');
      const history: any = await s.routes.listRouteVersions(
        'route-1',
        TENANT,
        {},
        'u-officer',
      );
      if (
        JSON.stringify(history).includes('Acacia') ||
        history.draft.learners.length ||
        history.draft.ridersEnrolled !== 0
      )
        violations.push('draft projection leaked a location or rider');
      s.world.all('transport_trips')[0].route_version_id = null;
      const enrol = await attempt(() =>
        s.assignments.assignLearnerToTrip(
          {
            tenantId: TENANT,
            tripId: TRIP,
            studentId: 'x',
            consentRef: 'c',
            intentId: 'i',
          },
          'u-officer',
        ),
      );
      if (enrol.ok || enrol.code === undefined)
        violations.push('a rider was enrolled on a draft route');
      // The legacy route assignment is a draft's other door: shut as well.
      const legacy = await attempt(() =>
        s.assignments.assignStudentToRoute(
          { studentId: learnerId(1), routeId: 'route-1', tenantId: TENANT },
          'u-admin',
        ),
      );
      if (legacy.ok || legacy.code !== 'TRANSPORT.ROUTE.NOT_PUBLISHED')
        violations.push(
          `a rider was enrolled on a draft route through the legacy assignment (${legacy.ok ? 'seated' : legacy.code})`,
        );
      if (s.world.all('transport_assignments').length > 0)
        violations.push('the legacy assignment wrote a rider on a draft');
      // Mixed versions: publish v1, schedule trip A, revise, publish v2, schedule trip B.
      const v1: any = await s.routes.publishRoute(
        'route-1',
        TENANT,
        'intent-1',
        'u-officer',
      );
      // Once a version is published the same legacy enrolment is admitted.
      const published = await attempt(() =>
        s.assignments.assignStudentToRoute(
          { studentId: learnerId(1), routeId: 'route-1', tenantId: TENANT },
          'u-admin',
        ),
      );
      if (!published.ok)
        violations.push(
          `a published route refused the legacy assignment (${published.code})`,
        );
      const tripCreate = async (day: string) => {
        const created: Row[] = [];
        const tx: any = {
          $transaction: async (work: any) => work(tx),
          $queryRaw: async () => [
            { id: 'veh-1', status: 'active', organization_id: ORG },
          ],
          transport_route_versions: s.world.prisma.transport_route_versions,
          transport_trips: {
            findFirst: async () => null,
            create: async ({ data }: Row) => (created.push(data), data),
          },
        };
        await createTripWithLockedVehicle(
          tx,
          TENANT,
          ORG,
          'veh-1',
          {
            tenant_id: TENANT,
            vehicle_id: 'veh-1',
            route_id: 'route-1',
            trip_date: new Date(day),
          },
          {
            id: `00000000-0000-4000-8000-${day.replace(/\D/g, '').padStart(12, '0')}`,
            digest: day,
          },
        );
        return created[0].route_version_id as string;
      };
      const tripA = await tripCreate('2026-10-12');
      const snapshotV1 = JSON.stringify(
        s.world.all('transport_route_versions')[0],
      );
      s.world.insert('route_stops', {
        id: 'st-3',
        route_id: 'route-1',
        stop_name: 'Library',
        stop_order: 3,
        pickup_time: null,
        dropoff_time: null,
        location_description: ADDRESS,
      });
      const v2: any = await s.routes.publishRoute(
        'route-1',
        TENANT,
        'intent-2',
        'u-officer',
      );
      const tripB = await tripCreate('2026-10-13');
      const versions = s.world.all('transport_route_versions');
      if (v1.version !== 1 || v2.version !== 2 || versions.length !== 2)
        violations.push(
          `versions ${v1.version}/${v2.version}/${versions.length}`,
        );
      if (tripA === tripB)
        violations.push('a later trip did not move to the newer version');
      if (JSON.stringify(versions[0]) !== snapshotV1)
        violations.push('version 1 changed after version 2 was published');
      if (JSON.stringify(versions).includes('Acacia'))
        violations.push('an address reached a published snapshot');
      // Replay of a publish returns the first version, never a new one.
      const replay: any = await s.routes.publishRoute(
        'route-1',
        TENANT,
        'intent-1',
        'u-officer',
      );
      if (
        !replay.replayed ||
        replay.version !== 1 ||
        s.world.all('transport_route_versions').length !== 2
      )
        violations.push('publish replay created a version');
      return violations;
    };
    expect(await scenario()).toEqual([]);

    // Schema test (SC-004): the new tables hold exactly the declared minimum.
    const schema = readFileSync(
      join(__dirname, '..', '..', 'prisma', 'schema.prisma'),
      'utf8',
    );
    const columns = (model: string) => {
      const body = schema.match(
        new RegExp(`model ${model} \\{([\\s\\S]*?)\\n\\}`),
      )![1];
      return body
        .split('\n')
        .map((l) => l.trim().split(/\s+/)[0])
        .filter((c) => /^[a-z_]+$/.test(c));
    };
    const declared: Record<string, string[]> = {
      transport_route_versions: [
        'id',
        'tenant_id',
        'organization_id',
        'route_id',
        'version',
        'stops',
        'published_by',
        'published_at',
        'intent_id',
      ],
      transport_vehicle_evidence: [
        'id',
        'tenant_id',
        'organization_id',
        'vehicle_id',
        'kind',
        'expires_at',
        'reference',
        'recorded_by',
        'created_at',
        'updated_at',
        'intent_id',
      ],
      transport_trip_assignments: [
        'id',
        'tenant_id',
        'organization_id',
        'trip_id',
        'student_id',
        'consent_ref',
        'status',
        'intent_id',
        'created_by',
        'created_at',
        'updated_at',
        'ended_at',
      ],
      transport_handover_authorities: [
        'id',
        'tenant_id',
        'organization_id',
        'student_id',
        'recipient_ref',
        'valid_from',
        'valid_to',
        'revoked_at',
        'created_by',
        'created_at',
        'intent_id',
      ],
      transport_custody_events: [
        'id',
        'tenant_id',
        'organization_id',
        'trip_id',
        'student_id',
        'kind',
        'recorded_by',
        'recipient_ref',
        'verification_ref',
        'resolves_event_id',
        'reason',
        'captured_at',
        'synced_at',
        'location_present',
        'stop_label',
      ],
      transport_incidents: [
        'id',
        'tenant_id',
        'organization_id',
        'trip_id',
        'student_id',
        'kind',
        'summary',
        'location_present',
        'stop_label',
        'escalation_state',
        'recorded_by',
        'captured_at',
        'synced_at',
      ],
      transport_incident_escalations: [
        'id',
        'tenant_id',
        'organization_id',
        'incident_id',
        'escalated_by',
        'authority_class',
        'reason',
        'escalated_at',
        'intent_id',
      ],
    };
    for (const [model, expected] of Object.entries(declared)) {
      expect(columns(model)).toEqual(expected);
      expect(
        policy.findForbiddenFields(
          Object.fromEntries(columns(model).map((c) => [c, 1])),
        ),
      ).toEqual([]);
    }
    // The bundled copy carries the in-mount assertions below. That it equals
    // supabase/migrations/20261020000100_bpa_transport.sql is asserted by
    // graph-transport-acceptance.repo-contract.test.ts at gate [84]: the
    // canonical mount carries only backend/ (INV-VERIFY-097).
    const bundledMigrationPath = join(
      __dirname,
      'fixtures/20261020000100_bpa_transport.sql',
    );
    const migration = readFileSync(bundledMigrationPath, 'utf8');
    expect(migration).toMatch(/ENABLE ROW LEVEL SECURITY/);
    for (const model of Object.keys(declared)) {
      expect(migration).toContain(
        `ALTER TABLE public.${model} ENABLE ROW LEVEL SECURITY`,
      );
      expect(migration).toContain(
        `REVOKE ALL ON TABLE public.${model} FROM anon, authenticated`,
      );
    }
    // Every trigger function follows the repo convention: no client role may call it.
    const triggerFunctions = [
      ...migration.matchAll(
        /CREATE OR REPLACE FUNCTION (public\.bpa_transport_\w+)\(\)/g,
      ),
    ].map((m) => m[1]);
    expect(triggerFunctions.length).toBeGreaterThanOrEqual(4);
    for (const fn of triggerFunctions) {
      expect(migration).toContain(
        `REVOKE ALL ON FUNCTION ${fn}() FROM PUBLIC, anon, authenticated;`,
      );
    }
    expect(migration.replace(/--.*$/gm, '')).not.toMatch(
      /latitude|longitude|gps|trail|address|phone|photo|birth|outbound|finding/i,
    );

    // Mutants must be caught: a draft that leaks learners/addresses, and a
    // version counter that reuses numbers.
    const leakyDraft = (route: Row) => ({
      ...real('projectDraftRoute')(route),
      learners: [{ id: 'x' }],
      ridersEnrolled: 3,
      stops: route.stops,
    });
    const reusesVersion = () => 1;
    expect(
      (await withMutant('projectDraftRoute', leakyDraft, scenario)).length,
    ).toBeGreaterThan(0);
    const reused = await withMutant(
      'nextRouteVersion',
      reusesVersion,
      async () => {
        const s = seedWorld({ learners: 1, routeVersion: false });
        s.world.insert('route_stops', {
          id: 'st-1',
          route_id: 'route-1',
          stop_name: 'Gate',
          stop_order: 1,
          pickup_time: null,
          dropoff_time: null,
          location_description: null,
        });
        await s.routes.publishRoute('route-1', TENANT, 'i1', 'u-officer');
        return attempt(() =>
          s.routes.publishRoute('route-1', TENANT, 'i2', 'u-officer'),
        );
      },
    );
    expect(reused.ok).toBe(false); // the unique (route, version) key refuses a reused number
  });

  it.each(['boarded', 'uncertain'] as const)(
    'withdrawal retains unresolved %s custody in the manifest until handover',
    async (state) => {
      const s = seedWorld({ capacity: 3, learners: 1 });
      const studentId = learnerId(1);
      await board(s, studentId, 'withdraw-board');
      if (state === 'uncertain')
        await alight(s, studentId, 'withdraw-uncertain', {
          outcome: 'uncertain',
        });
      s.world
        .all('students')
        .find((student) => student.id === studentId)!.deleted_at = new Date();
      expect(
        await endLearnerTripAssignments(
          s.world.prisma,
          TENANT,
          studentId,
          new Date(),
        ),
      ).toBe(1);
      const manifest = await s.trips.getManifest(as('u-officer'), TRIP);
      expect(manifest.learners).toEqual([
        expect.objectContaining({ studentId, state }),
      ]);
      expect(manifest.counts).toMatchObject({ total: 1, [state]: 1 });
      // Ending membership frees the seat; it never resolves physical custody.
      expect(s.world.all('transport_trip_assignments')[0].status).toBe('ended');
      s.world.insert('transport_custody_events', {
        tenant_id: TENANT,
        organization_id: ORG,
        trip_id: TRIP,
        student_id: studentId,
        kind: state === 'uncertain' ? 'uncertain_resolved' : 'alighted',
      });
      expect(
        (await s.trips.getManifest(as('u-officer'), TRIP)).counts.total,
      ).toBe(0);
    },
  );

  it('BP-TRANSPORT-VEHICLE-AC-001: stale capacity or missing safety evidence blocks new assignments; no fitness claim', async () => {
    type Case = { name: string; mutate: (s: Seed) => void; blocked: boolean };
    const evidence = (s: Seed, kind: string) =>
      s.world.all('transport_vehicle_evidence').find((e) => e.kind === kind)!;
    const cases: Case[] = [
      { name: 'complete records', mutate: () => undefined, blocked: false },
      {
        name: 'no school policy',
        mutate: (s) => s.world.all('tenant_settings').splice(0),
        blocked: true,
      },
      {
        name: 'malformed policy entry',
        mutate: (s) => {
          s.world.all('tenant_settings')[0].settings.required_evidence_kinds = [
            'insurance',
            'Bad Kind!',
          ];
        },
        blocked: true,
      },
      {
        name: 'policy of the wrong type',
        mutate: (s) => {
          s.world.all('tenant_settings')[0].settings.required_evidence_kinds =
            'insurance';
        },
        blocked: true,
      },
      {
        name: 'missing required kind',
        mutate: (s) => {
          s.world
            .all('transport_vehicle_evidence')
            .splice(
              s.world
                .all('transport_vehicle_evidence')
                .indexOf(evidence(s, 'insurance')),
              1,
            );
        },
        blocked: true,
      },
      {
        name: 'expired required kind',
        mutate: (s) => {
          evidence(s, 'insurance').expires_at = PAST;
        },
        blocked: true,
      },
      {
        name: 'blank reference',
        mutate: (s) => {
          evidence(s, 'insurance').reference = '  ';
        },
        blocked: true,
      },
      {
        name: 'stale capacity',
        mutate: (s) => {
          evidence(s, 'capacity').expires_at = PAST;
        },
        blocked: true,
      },
      {
        name: 'missing capacity evidence',
        mutate: (s) => {
          s.world
            .all('transport_vehicle_evidence')
            .splice(
              s.world
                .all('transport_vehicle_evidence')
                .indexOf(evidence(s, 'capacity')),
              1,
            );
        },
        blocked: true,
      },
      {
        name: 'invalid capacity',
        mutate: (s) => {
          s.world.all('transport_vehicles')[0].capacity = 0;
        },
        blocked: true,
      },
    ];
    const scenario = async () => {
      const violations: string[] = [];
      const labels = new Set<string>();
      for (const c of cases) {
        const s = seedWorld({ capacity: 10, learners: 0 });
        s.world.insert('students', {
          id: 'applicant',
          tenant_id: TENANT,
          organization_id: ORG,
          deleted_at: null,
        });
        c.mutate(s);
        const records = await attempt(() =>
          s.fleet.getVehicleRecords('veh-1', TENANT, 'u-officer'),
        );
        const result = await attempt(() =>
          s.assignments.assignLearnerToTrip(
            {
              tenantId: TENANT,
              tripId: TRIP,
              studentId: 'applicant',
              consentRef: 'c',
              intentId: `i-${c.name}`,
            },
            'u-officer',
          ),
        );
        if (!records.ok) {
          violations.push(`${c.name}: records failed ${records.code}`);
          continue;
        }
        labels.add(records.value.label);
        if (c.blocked) {
          if (result.ok) violations.push(`${c.name}: a learner was assigned`);
          else if (
            result.code !== 'TRANSPORT.VEHICLE.RECORDS_INCOMPLETE' &&
            result.code !== 'TRANSPORT.CAPACITY.EXCEEDED'
          )
            violations.push(`${c.name}: refused with ${result.code}`);
          if (records.value.assignable)
            violations.push(`${c.name}: reported assignable`);
          if (s.world.all('transport_trip_assignments').length !== 0)
            violations.push(`${c.name}: a row was created`);
        } else if (!result.ok || !records.value.assignable) {
          violations.push(`${c.name}: complete records were refused`);
        }
        if (
          /\b(safe|fit|roadworthy|certified)\b/i.test(
            JSON.stringify(records.value),
          )
        )
          violations.push(`${c.name}: fitness claim in the status`);
      }
      for (const label of labels)
        if (!['records complete', 'records incomplete'].includes(label))
          violations.push(`unexpected label ${label}`);
      return violations;
    };
    expect(await scenario()).toEqual([]);

    // Every combination of the evidence verdict produces only the two labels.
    const now = new Date();
    for (const capacityLive of [true, false]) {
      for (const insuranceLive of [true, false, null]) {
        for (const policyOn of [true, false]) {
          const verdict = policy.evaluateVehicleRecords({
            capacity: 30,
            evidence: [
              {
                kind: 'capacity',
                expiresAt: capacityLive ? FUTURE : PAST,
                reference: 'plate',
              },
              ...(insuranceLive === null
                ? []
                : [
                    {
                      kind: 'insurance',
                      expiresAt: insuranceLive ? FUTURE : PAST,
                      reference: 'p',
                    },
                  ]),
            ],
            policy: policyOn ? { requiredKinds: ['insurance'] } : null,
            now,
          });
          expect(Object.values(policy.VEHICLE_RECORDS_LABEL)).toContain(
            verdict.label,
          );
          expect(policy.containsAssuranceClaim(verdict.label)).toBe(false);
          expect(verdict.assignable).toBe(
            capacityLive && insuranceLive === true && policyOn,
          );
        }
      }
    }

    // Mutants must be caught: records that ignore expiry, and a status that
    // claims the vehicle is safe.
    const ignoresExpiry = (input: Row) =>
      real('evaluateVehicleRecords')({
        ...input,
        evidence: input.evidence.map((e: Row) => ({ ...e, expiresAt: null })),
      });
    const claimsSafe = (input: Row) => ({
      ...real('evaluateVehicleRecords')(input),
      label: 'safe to drive',
    });
    expect(
      (await withMutant('evaluateVehicleRecords', ignoresExpiry, scenario))
        .length,
    ).toBeGreaterThan(0);
    expect(
      (await withMutant('evaluateVehicleRecords', claimsSafe, scenario)).length,
    ).toBeGreaterThan(0);
  });
});
