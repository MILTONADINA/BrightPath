import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  type VehicleEvidenceItem,
  type VehicleRecordsVerdict,
  evaluateVehicleRecords,
  parseEvidencePolicy,
} from '../common/graph-transport-policy-helper';
import { toDateOnly } from './transport-date-only.helper';
import {
  TRANSPORT_VEHICLE_DETAIL_ROLES,
  resolveTransportOrganizationScope,
  transportOrganizationWhere,
} from './transport-read-organization-scope.helper';
import {
  VEHICLE_SELECT,
  VehicleScopeRow,
  auditTransport,
} from './transport-access.helper';
import {
  Db,
  TRANSPORT_POLICY_CATEGORY,
  TRANSPORT_SCHEMA,
  TransportContext,
} from './transport-core.helper';

/**
 * The transport policy is tenant-wide (API-TRANSPORT-POLICY-001 in
 * docs/architecture/specs/API_DESIGN_SPEC.md): `tenant_settings` has no
 * organization_id, so one row governs every school in the tenant.
 */
export async function readTransportPolicy(db: Db, tenantId: string) {
  const row = await db.tenant_settings.findFirst({
    where: { tenant_id: tenantId, setting_category: TRANSPORT_POLICY_CATEGORY },
    select: { settings: true },
  });
  const settings = row?.settings ?? null;
  return {
    evidence: parseEvidencePolicy(settings),
    guardianPathEnabled:
      typeof settings === 'object' &&
      settings !== null &&
      'guardian_assignment_enabled' in settings &&
      settings.guardian_assignment_enabled === true,
  };
}

export const DAY_MS = 86_400_000;

/** The vehicle's own insurance/service dates count as evidence (dates are valid through their day). */
export function legacyVehicleEvidence(
  vehicle: VehicleScopeRow,
): VehicleEvidenceItem[] {
  const items: VehicleEvidenceItem[] = [];
  const endOfDay = (date: Date | null) =>
    date ? new Date(date.getTime() + DAY_MS) : null;
  if (vehicle.insurance_policy) {
    items.push({
      kind: 'insurance',
      expiresAt: endOfDay(vehicle.insurance_expiry),
      reference: vehicle.insurance_policy,
    });
  }
  if (vehicle.last_service_date) {
    items.push({
      kind: 'service',
      expiresAt: endOfDay(vehicle.next_service_due),
      reference: `serviced ${vehicle.last_service_date.toISOString().slice(0, 10)}`,
    });
  }
  return items;
}

export interface VehicleEvidenceQuery {
  where: {
    tenant_id: string;
    organization_id: string;
    vehicle_id: string;
    kind?: { gt: string };
  };
  select: { kind: true; expires_at: true; reference: true };
  orderBy: { kind: 'asc' };
  take: number;
}

export interface VehicleEvidenceSource {
  transport_vehicle_evidence: {
    findMany(query: VehicleEvidenceQuery): Promise<
      Array<{
        kind: string;
        expires_at: Date | null;
        reference: string;
      }>
    >;
  };
}

const EVIDENCE_PAGE = 100;

/** Evidence rows win; the vehicle's own fields fill kinds that have no row. */
export function loadVehicleEvidence(
  db: VehicleEvidenceSource,
  tenantId: string,
  vehicle: VehicleScopeRow,
): Promise<VehicleEvidenceItem[]> {
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    // Kinds are free-form (one row each), so read every page: a truncated
    // read would let a legacy fallback stand in for an unread override.
    const rows: Array<{
      kind: string;
      expires_at: Date | null;
      reference: string;
    }> = [];
    let after: string | undefined;
    for (;;) {
      const page = await db.transport_vehicle_evidence.findMany({
        where: {
          tenant_id: tenantId,
          organization_id: vehicle.organization_id,
          vehicle_id: vehicle.id,
          ...(after === undefined ? {} : { kind: { gt: after } }),
        },
        select: { kind: true, expires_at: true, reference: true },
        orderBy: { kind: 'asc' },
        take: EVIDENCE_PAGE,
      });
      rows.push(...page);
      if (page.length < EVIDENCE_PAGE) break;
      after = page[page.length - 1].kind;
    }
    const items = rows.map((row) => ({
      kind: row.kind,
      expiresAt: row.expires_at,
      reference: row.reference,
    }));
    const present = new Set(items.map((item) => item.kind));
    return [
      ...items,
      ...legacyVehicleEvidence(vehicle).filter(
        (item) => !present.has(item.kind),
      ),
    ];
  });
}

export async function vehicleRecordsFor(
  db: Db,
  tenantId: string,
  vehicle: VehicleScopeRow,
  now = new Date(),
): Promise<VehicleRecordsVerdict> {
  const [evidence, policy] = await Promise.all([
    loadVehicleEvidence(db, tenantId, vehicle),
    readTransportPolicy(db, tenantId),
  ]);
  return evaluateVehicleRecords({
    capacity: vehicle.capacity,
    evidence,
    policy: policy.evidence,
    now,
  });
}

/** FR-013/FR-014: records status for one vehicle in the caller's school scope. */
export async function getVehicleRecordsView(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  vehicleId: string,
) {
  const scope = await resolveTransportOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    TRANSPORT_VEHICLE_DETAIL_ROLES,
  );
  const vehicle = await prisma.transport_vehicles.findFirst({
    where: {
      id: vehicleId,
      tenant_id: tenantId,
      ...transportOrganizationWhere(scope),
    },
    select: VEHICLE_SELECT,
  });
  if (!vehicle) throw new NotFoundException('Vehicle not found');
  return {
    vehicleId: vehicle.id,
    ...(await vehicleRecordsFor(prisma, tenantId, vehicle)),
  };
}

export interface VehicleEvidenceInput {
  kind: string;
  expires_at?: string | null;
  reference: string;
}

/** Upsert by (tenant, vehicle, kind), skipping an unchanged row; the vehicle's school is the row's school. */
export function upsertVehicleEvidence(
  db: Db,
  ctx: TransportContext,
  vehicle: { id: string; organization_id: string },
  items: readonly VehicleEvidenceInput[],
): Promise<void> {
  return requireAppliedSchema(...TRANSPORT_SCHEMA, async () => {
    for (const item of items) {
      const expiresAt = item.expires_at ? new Date(item.expires_at) : null;
      const where = {
        tenant_id_vehicle_id_kind: {
          tenant_id: ctx.tenantId,
          vehicle_id: vehicle.id,
          kind: item.kind,
        },
      };
      const current = await db.transport_vehicle_evidence.findUnique({
        where,
        select: { reference: true, expires_at: true },
      });
      // A replayed identical write changes nothing: it must not re-stamp
      // recorded_by with whoever replays it.
      if (
        current?.reference === item.reference &&
        (current.expires_at?.getTime() ?? null) ===
          (expiresAt?.getTime() ?? null)
      ) {
        continue;
      }
      await db.transport_vehicle_evidence.upsert({
        where,
        create: {
          tenant_id: ctx.tenantId,
          organization_id: vehicle.organization_id,
          vehicle_id: vehicle.id,
          kind: item.kind,
          expires_at: expiresAt,
          reference: item.reference,
          recorded_by: ctx.userId,
        },
        update: {
          expires_at: expiresAt,
          reference: item.reference,
          recorded_by: ctx.userId,
          updated_at: new Date(),
        },
      });
    }
  });
}

/** Register a vehicle with its evidence in one transaction and report records. */
export async function createVehicleWithEvidence(
  prisma: PrismaService,
  data: Prisma.transport_vehiclesUncheckedCreateInput & {
    evidence?: VehicleEvidenceInput[];
  },
  actorUserId: string,
) {
  const { evidence = [], ...vehicleData } = data;
  const ctx = { tenantId: vehicleData.tenant_id, userId: actorUserId };
  return prisma.$transaction(async (tx) => {
    const vehicle = await tx.transport_vehicles.create({
      data: {
        ...vehicleData,
        // insurance_expiry is a date-only (@db.Date) column; coerce raw string.
        insurance_expiry: toDateOnly(vehicleData.insurance_expiry),
      },
    });
    await upsertVehicleEvidence(tx, ctx, vehicle, evidence);
    await auditTransport(
      tx,
      ctx,
      'transport.vehicle.registered',
      { type: 'transport_vehicle', id: vehicle.id },
      { evidence: evidence.length },
    );
    return {
      ...vehicle,
      records: await vehicleRecordsFor(tx, ctx.tenantId, vehicle),
    };
  });
}

/** Update a vehicle (and any evidence sent with it) and report records. */
export async function updateVehicleWithEvidence(
  prisma: PrismaService,
  ctx: TransportContext,
  vehicle: { id: string; organization_id: string },
  data: Prisma.transport_vehiclesUncheckedUpdateInput & {
    evidence?: VehicleEvidenceInput[];
  },
) {
  const { evidence = [], ...vehicleData } = data;
  return prisma.$transaction(async (tx) => {
    const updated = await tx.transport_vehicles.update({
      where: {
        id: vehicle.id,
        tenant_id: ctx.tenantId,
        organization_id: vehicle.organization_id,
      },
      data: {
        ...vehicleData,
        insurance_expiry: toDateOnly(vehicleData.insurance_expiry),
        updated_at: new Date(),
      },
    });
    await upsertVehicleEvidence(tx, ctx, vehicle, evidence);
    await auditTransport(
      tx,
      ctx,
      'transport.vehicle.updated',
      { type: 'transport_vehicle', id: vehicle.id },
      { evidence: evidence.length },
    );
    return {
      ...updated,
      records: await vehicleRecordsFor(tx, ctx.tenantId, updated),
    };
  });
}
