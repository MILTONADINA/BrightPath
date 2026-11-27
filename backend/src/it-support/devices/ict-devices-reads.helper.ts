import {
  ICT_OPERATION,
  type IctGrantSource,
} from '../../common/capabilities/ict-support.capabilities';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../../common/keyset-pagination.helper';
import { PrismaService } from '../../prisma/prisma.service';
import type { IctDeviceListQueryDto } from './dto/ict-devices.dto';
import { ictDeviceNotFound, logIctDenial } from './ict-devices-errors';
import {
  ICT_CUSTODY_EVENT_SELECT,
  ICT_DEVICE_SELECT,
  decodeSequenceCursor,
  encodeSequenceCursor,
  toIctCustodyEventView,
  toIctDeviceView,
} from './ict-devices-projection.helper';
import {
  type IctActor,
  deviceScopeWhere,
  resolveIctLeaves,
} from './ict-devices-scope.helper';

/** Keyset page of devices across the caller's granted leaves (tenant + leaf). */
export async function listIctDevices(
  prisma: PrismaService,
  grants: IctGrantSource,
  actor: IctActor,
  query: IctDeviceListQueryDto,
) {
  const leaves = await resolveIctLeaves(
    prisma,
    grants,
    actor,
    ICT_OPERATION.DEVICE_LIST,
  );
  const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
  const where = { tenant_id: actor.tenantId, organization_id: { in: leaves } };
  const [rows, total] = await Promise.all([
    prisma.ict_devices.findMany({
      where,
      select: ICT_DEVICE_SELECT,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
    }),
    prisma.ict_devices.count({ where }),
  ]);
  const page = toCursorPage(rows, limit, total);
  return { data: page.data.map(toIctDeviceView), meta: page.meta };
}

/** Ordered custody history of one scoped device (tenant + leaf + device id). */
export async function listIctCustodyEvents(
  prisma: PrismaService,
  actor: IctActor,
  device: { id: string; organization_id: string },
  query: IctDeviceListQueryDto,
) {
  const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
  const where = {
    tenant_id: actor.tenantId,
    organization_id: device.organization_id,
    device_id: device.id,
  };
  const [rows, total] = await Promise.all([
    prisma.ict_device_custody_events.findMany({
      where: {
        ...where,
        sequence_no: { gt: decodeSequenceCursor(query.after) },
      },
      select: ICT_CUSTODY_EVENT_SELECT,
      orderBy: [{ sequence_no: 'asc' }],
      take: limit + 1,
    }),
    prisma.ict_device_custody_events.count({ where }),
  ]);
  const hasMore = rows.length > limit;
  const data = rows.slice(0, limit);
  const last = data.at(-1);
  return {
    data: data.map(toIctCustodyEventView),
    meta: {
      total,
      limit,
      hasMore,
      nextCursor:
        hasMore && last ? encodeSequenceCursor(last.sequence_no) : null,
    },
  };
}

/** Uniform 404 for unknown, sibling-school and foreign-tenant ids alike. */
export async function findScopedIctDevice(
  prisma: PrismaService,
  grants: IctGrantSource,
  actor: IctActor,
  deviceId: string,
  op: (typeof ICT_OPERATION)[keyof typeof ICT_OPERATION],
) {
  const leaves = await resolveIctLeaves(prisma, grants, actor, op);
  const device = await prisma.ict_devices.findFirst({
    where: deviceScopeWhere(actor.tenantId, leaves, deviceId),
    select: ICT_DEVICE_SELECT,
  });
  if (!device) {
    logIctDenial(op.operationId, 'resource_out_of_scope');
    throw ictDeviceNotFound();
  }
  return device;
}
