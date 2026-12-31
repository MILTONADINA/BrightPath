import { ErrorCode } from '../../common/errors/error-codes';
import {
  captureAdmission,
  type ObservationSource,
} from '../../common/graph-work-and-leave-policy-helper';
import {
  isUniqueViolation,
  notFound,
  refuse,
  workLeaveError,
  type WorkLeaveActor,
  type WorkLeaveDeps,
} from './work-leave-access.helper';
import type { ChangeCaptureSettingDto } from './dto/work-leave-capture-settings.dto';

/**
 * J172 (feature 43, PROVISIONAL 2026-12-30): the capture_capabilities writer.
 * `schools` is what the named grant covers, decided by the route door.
 * LOCATION and BIOMETRIC can only be switched off (O-43-1(c), LB-08).
 */
export const CAPTURE_SETTING_CHANNELS = [
  'QR',
  'CARD',
  'LOCATION',
  'BIOMETRIC',
] as const;
export type CaptureSettingChannel = (typeof CAPTURE_SETTING_CHANNELS)[number];

const SWITCHABLE: readonly ObservationSource[] = ['QR', 'CARD'];

type Deps = Pick<WorkLeaveDeps, 'prisma' | 'audit'>;

interface StoredSetting {
  enabled: boolean;
  impact_assessment_id: string | null;
  accessible_alternative_id: string | null;
  updated_at: Date;
}

const view = (channel: CaptureSettingChannel, row: StoredSetting | null) => {
  const changeable = SWITCHABLE.includes(channel);
  return {
    channel,
    enabled: !!row && captureAdmission(channel, row).ok,
    changeable,
    requires: changeable
      ? null
      : 'Requires impact assessment and accessible alternative',
    updated_at: row ? row.updated_at.toISOString() : null,
  };
};

function assertSchool(schools: readonly string[], organizationId: string) {
  if (!schools.includes(organizationId)) throw notFound();
}

export async function readCaptureSettings(
  deps: Deps,
  actor: WorkLeaveActor,
  schools: readonly string[],
  organizationId: string,
) {
  assertSchool(schools, organizationId);
  const rows = await deps.prisma.capture_capabilities.findMany({
    where: { tenant_id: actor.tenantId, organization_id: organizationId },
    take: CAPTURE_SETTING_CHANNELS.length,
  });
  return {
    organization_id: organizationId,
    channels: CAPTURE_SETTING_CHANNELS.map((channel) =>
      view(channel, rows.find((row) => row.channel === channel) ?? null),
    ),
  };
}

const stale = () => workLeaveError(ErrorCode.WORK_LEAVE_VERSION_STALE);

export async function changeCaptureSetting(
  deps: Deps,
  actor: WorkLeaveActor,
  schools: readonly string[],
  organizationId: string,
  channel: CaptureSettingChannel,
  body: ChangeCaptureSettingDto,
) {
  assertSchool(schools, organizationId);
  if (body.enabled && !SWITCHABLE.includes(channel)) {
    return refuse(
      deps,
      actor,
      `time.capture.setting.${channel.toLowerCase()}`,
      ErrorCode.WORK_LEAVE_CAPTURE_NOT_ADMITTED,
    );
  }
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: organizationId,
    channel,
  };
  try {
    return await deps.prisma.$transaction(async (tx) => {
      const row = await tx.capture_capabilities.findFirst({ where: scope });
      // A missing row is off; asking for the current state writes nothing.
      if ((row?.enabled ?? false) === body.enabled) return view(channel, row);
      const read = body.expected_updated_at
        ? new Date(body.expected_updated_at).getTime()
        : null;
      // Switching off is containment and is never refused as stale.
      if (body.enabled && (row?.updated_at.getTime() ?? null) !== read) {
        throw stale();
      }
      const change = {
        enabled: body.enabled,
        changed_by: actor.actorUserId,
        updated_at: new Date(),
      };
      let id: string;
      if (row) {
        const written = await tx.capture_capabilities.updateMany({
          where: { ...scope, id: row.id, updated_at: row.updated_at },
          data: change,
        });
        if (written.count !== 1) throw stale();
        id = row.id;
      } else {
        const created = await tx.capture_capabilities.create({
          data: { ...scope, ...change },
        });
        id = created.id;
      }
      await deps.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.actorUserId,
          action: 'UPDATE',
          resourceType: `time.capture_setting.${body.enabled ? 'enabled' : 'disabled'}`,
          resourceId: id,
          schoolId: organizationId,
        },
        { tx },
      );
      return view(channel, {
        impact_assessment_id: row?.impact_assessment_id ?? null,
        accessible_alternative_id: row?.accessible_alternative_id ?? null,
        ...change,
      });
    });
  } catch (error) {
    // Two first writes raced on the unique channel key.
    if (isUniqueViolation(error)) throw stale();
    throw error;
  }
}
