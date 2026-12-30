import type { Prisma } from '@prisma/client';
import type { AuditService } from '../../audit/audit.service';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  ICT_DEVICE_AUDIT,
  ICT_REGISTRATION_REASON,
  type IctDeviceStatus,
} from './ict-devices.constants';
import {
  ictAssetTagConflict,
  ictIntentConflict,
  ictVersionConflict,
} from './ict-devices-errors';
import {
  ICT_CUSTODY_EVENT_SELECT,
  ICT_DEVICE_SELECT,
  type IctCustodyEventRow,
  type IctDeviceRow,
  isUniqueViolationOn,
  toIctCustodyEventView,
  toIctDeviceView,
} from './ict-devices-projection.helper';

export interface IctRegisterInput {
  tenantId: string;
  actorId: string;
  organizationId: string;
  intentId: string;
  digest: string;
  assetTag: string;
  type: string;
  status: IctDeviceStatus;
  location: string | null;
  custodianId: string | null;
}

export interface IctCustodyInput {
  tenantId: string;
  actorId: string;
  intentId: string;
  digest: string;
  expectedVersion: number;
  toCustodianId: string | null;
  reason: string;
}

export function mutationResult(
  device: IctDeviceRow,
  event: IctCustodyEventRow | null,
  replayed: boolean,
) {
  return {
    device: toIctDeviceView(device),
    custody_event: event ? toIctCustodyEventView(event) : null,
    replayed,
  };
}

/**
 * Registration: device row, its first custody event (when a custodian is
 * named) and the audit fact commit or roll back together (FR-004,
 * BP-AUDIT-ATOMICITY-001). The audit carries opaque ids only.
 */
export async function registerDeviceAtomically(
  prisma: PrismaService,
  audit: AuditService,
  input: IctRegisterInput,
) {
  try {
    return await prisma.$transaction(async (tx) => {
      const device = await tx.ict_devices.create({
        data: {
          tenant_id: input.tenantId,
          organization_id: input.organizationId,
          asset_tag: input.assetTag,
          type: input.type,
          status: input.status,
          location: input.location,
          current_custodian_id: input.custodianId,
          version: 1,
          intent_id: input.intentId,
          intent_digest: input.digest,
          created_by: input.actorId,
        },
        select: ICT_DEVICE_SELECT,
      });
      const event = input.custodianId
        ? await appendCustodyEvent(
            tx,
            input,
            device.id,
            1,
            null,
            input.custodianId,
            ICT_REGISTRATION_REASON,
          )
        : null;
      await audit.logAwait(
        {
          tenantId: input.tenantId,
          userId: input.actorId,
          action: 'CREATE',
          resourceType: ICT_DEVICE_AUDIT.REGISTERED,
          resourceId: device.id,
          schoolId: input.organizationId,
          changes: {
            intent_id: input.intentId,
            version: 1,
            custody_event_id: event?.id ?? null,
          },
        },
        { tx },
      );
      return mutationResult(device, event, false);
    });
  } catch (error) {
    if (isUniqueViolationOn(error, 'intent')) return null; // caller replays
    if (isUniqueViolationOn(error, 'asset_tag')) throw ictAssetTagConflict();
    throw error;
  }
}

/**
 * Custody correction: compare-and-set on the device version, then append the
 * transition. A lost race changes nothing and answers ICT.VERSION.CONFLICT with
 * the latest committed custodian; the current custodian is always the last
 * committed transition (Edge Cases: re-assigned twice in quick succession).
 */
export async function correctCustodyAtomically(
  prisma: PrismaService,
  audit: AuditService,
  device: IctDeviceRow,
  input: IctCustodyInput,
) {
  if (device.version !== input.expectedVersion)
    throw ictVersionConflict(device);
  const nextVersion = input.expectedVersion + 1;
  try {
    return await prisma.$transaction(async (tx) => {
      const updated = await tx.ict_devices.updateMany({
        where: {
          id: device.id,
          tenant_id: input.tenantId,
          organization_id: device.organization_id,
          version: input.expectedVersion,
        },
        data: {
          current_custodian_id: input.toCustodianId,
          version: nextVersion,
          updated_at: new Date(),
        },
      });
      if (updated.count !== 1) {
        const latest = await tx.ict_devices.findFirst({
          where: {
            id: device.id,
            tenant_id: input.tenantId,
            organization_id: device.organization_id,
          },
          select: ICT_DEVICE_SELECT,
        });
        throw ictVersionConflict(latest ?? device);
      }
      const event = await appendCustodyEvent(
        tx,
        { ...input, organizationId: device.organization_id },
        device.id,
        nextVersion,
        device.current_custodian_id ?? null,
        input.toCustodianId,
        input.reason,
      );
      await audit.logAwait(
        {
          tenantId: input.tenantId,
          userId: input.actorId,
          action: 'UPDATE',
          resourceType: ICT_DEVICE_AUDIT.CUSTODY_CHANGED,
          resourceId: device.id,
          schoolId: device.organization_id,
          changes: {
            intent_id: input.intentId,
            version: nextVersion,
            custody_event_id: event.id,
          },
        },
        { tx },
      );
      const after = await tx.ict_devices.findFirstOrThrow({
        where: {
          id: device.id,
          tenant_id: input.tenantId,
          organization_id: device.organization_id,
        },
        select: ICT_DEVICE_SELECT,
      });
      return mutationResult(after, event, false);
    });
  } catch (error) {
    if (isUniqueViolationOn(error, 'intent')) return null; // caller replays
    if (isUniqueViolationOn(error, 'sequence'))
      throw ictVersionConflict(device);
    throw error;
  }
}

function appendCustodyEvent(
  tx: Prisma.TransactionClient,
  input: {
    tenantId: string;
    actorId: string;
    organizationId: string;
    intentId: string;
    digest: string;
  },
  deviceId: string,
  sequenceNo: number,
  fromCustodianId: string | null,
  toCustodianId: string | null,
  reason: string,
) {
  return tx.ict_device_custody_events.create({
    data: {
      tenant_id: input.tenantId,
      organization_id: input.organizationId,
      device_id: deviceId,
      sequence_no: sequenceNo,
      from_custodian_id: fromCustodianId,
      to_custodian_id: toCustodianId,
      reason,
      actor_id: input.actorId,
      intent_id: input.intentId,
      intent_digest: input.digest,
    },
    select: ICT_CUSTODY_EVENT_SELECT,
  });
}

/**
 * Replay lookup for a custody intent, predicated on tenant AND leaf AND device.
 * Same intent + same digest returns the committed outcome (exactly one event);
 * same intent + different digest is a conflict; no row means "not yet run".
 */
export async function replayCustodyIntent(
  prisma: PrismaService,
  tenantId: string,
  device: IctDeviceRow,
  intentId: string,
  digest: string,
) {
  const prior = await prisma.ict_device_custody_events.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: device.organization_id,
      device_id: device.id,
      intent_id: intentId,
    },
    select: { ...ICT_CUSTODY_EVENT_SELECT, intent_digest: true },
  });
  if (!prior) return null;
  if (prior.intent_digest !== digest) throw ictIntentConflict();
  const current = await prisma.ict_devices.findFirstOrThrow({
    where: {
      id: device.id,
      tenant_id: tenantId,
      organization_id: device.organization_id,
    },
    select: ICT_DEVICE_SELECT,
  });
  const { intent_digest: _digest, ...event } = prior;
  return mutationResult(current, event, true);
}

/** Replay lookup for a registration intent, predicated on tenant AND leaf AND intent. */
export async function replayRegisterIntent(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  intentId: string,
  digest: string,
) {
  const prior = await prisma.ict_devices.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      intent_id: intentId,
    },
    select: { ...ICT_DEVICE_SELECT, intent_digest: true },
  });
  if (!prior) return null;
  if (prior.intent_digest !== digest) throw ictIntentConflict();
  const { intent_digest: _digest, ...device } = prior;
  const event = await prisma.ict_device_custody_events.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: organizationId,
      device_id: device.id,
      intent_id: intentId,
    },
    select: ICT_CUSTODY_EVENT_SELECT,
  });
  return mutationResult(device, event, true);
}
