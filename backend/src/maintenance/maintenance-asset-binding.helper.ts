import { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../common/errors';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { intentReusedWithDifferentRequest } from '../assets/asset-intent-conflict.helper';
import { MaintenanceCompletionFindingsDto } from './dto/maintenance-completion.dto';
import { type MaintenanceActorContext } from './maintenance-scope.helper';

/**
 * FR-006 / FR-014 (BP-BLUEPRINT-0752-001): the asset a new work order is for.
 * The asset must be in the caller's tenant AND the work order's school leaf;
 * the composite FK (asset_id, tenant_id, organization_id) is the database
 * backstop. Returns null when no asset was named.
 */
export async function resolveMaintenanceAssetId(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  assetId?: string,
): Promise<string | null> {
  if (!assetId) return null;
  const asset = await prisma.assets.findFirst({
    where: {
      id: assetId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: { id: true },
  });
  if (!asset) {
    throw new DomainException(
      ErrorCode.MAINTENANCE_ASSET_NOT_FOUND,
      'That asset is not registered at this school.',
    );
  }
  return asset.id;
}

export interface SchoolLocalInstant {
  /** Calendar day at the school, as UTC midnight for a @db.Date column. */
  date: Date;
  /** Wall-clock time at the school, HH:MM:SS. */
  time: string;
  /** The IANA timezone the local instant was derived in. */
  timezone: string;
}

/**
 * FR-006: the school-local date and time of `at`, derived on the server.
 * organizations has no timezone column, so the tenant's timezone governs every
 * school of the tenant (resolveTenantTimezone validates it, falling back to UTC
 * and recording which zone was used).
 */
export async function schoolLocalInstant(
  prisma: Pick<PrismaService, 'tenants'>,
  tenantId: string,
  at: Date,
): Promise<SchoolLocalInstant> {
  const timezone = await resolveTenantTimezone(prisma, tenantId);
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(
    at,
  );
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(at);
  return { date: new Date(`${day}T00:00:00.000Z`), time, timezone };
}

/** FR-006: the structured findings as a plain jsonb object, or DB NULL. */
export function findingsDetailJson(
  detail: MaintenanceCompletionFindingsDto | undefined,
): Prisma.InputJsonValue | typeof Prisma.DbNull {
  if (!detail) return Prisma.DbNull;
  return {
    parts: detail.parts.map((p) => ({
      part: p.part,
      part_ref: p.partRef ?? null,
      quantity: p.quantity,
      unit: p.unit,
    })),
    meter_readings: detail.meterReadings.map((m) => ({
      meter: m.meter,
      value: m.value,
      unit: m.unit,
    })),
  };
}

/** A completion is always filed under its work order's school leaf. */
export function requireWorkOrderSchool(organizationId: string | null): string {
  if (!organizationId) {
    throw new DomainException(
      ErrorCode.MAINTENANCE_SCHOOL_REQUIRED,
      'Assign this work order to its school before recording a completion.',
    );
  }
  return organizationId;
}

/**
 * A replayed intent is answered only inside the caller's school scope. A row
 * outside it is reported as a reused intent and never returned.
 */
export function assertIntentInScope(
  ctx: MaintenanceActorContext,
  organizationId: string,
  operation: string,
): void {
  if (!scopeCoversOrganization(ctx.scope, organizationId)) {
    throw intentReusedWithDifferentRequest(operation);
  }
}
