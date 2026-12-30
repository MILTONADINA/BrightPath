import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { STATE_ROW_ID } from './release-control.helper';

type ProfileReader = Pick<
  PrismaService,
  'release_control_state' | 'release_profile_manifests'
>;

export interface ActiveProfileSnapshot {
  manifest_id: string;
  tenant_ids: readonly string[];
  operation_ids: readonly string[];
  effective_from: Date;
  effective_to: Date;
}

/**
 * Feature 39 FR-009: pure PROFILE fact. The operation is valid under the
 * profile only when the ACTIVE admitted manifest binds the tenant, lists the
 * exact catalogue_operation_id, is inside its effective window, and no
 * emergency disable is in force. Anything missing denies.
 */
export function profileFactFrom(
  snapshot: ActiveProfileSnapshot | null,
  tenantId: string,
  catalogueOperationId: string,
  emergencyDisabled: boolean,
  now: Date,
): boolean {
  if (emergencyDisabled || !snapshot) return false;
  const t = now.getTime();
  return (
    snapshot.tenant_ids.includes(tenantId) &&
    snapshot.operation_ids.includes(catalogueOperationId) &&
    snapshot.effective_from.getTime() <= t &&
    t < snapshot.effective_to.getTime()
  );
}

/**
 * Reads the active profile (control-plane class: the manifest rows carry no
 * tenant column; the tenant binding is the verified `tenant_ids` set checked
 * in profileFactFrom). An unreadable authority fails closed with 503
 * RELEASE.AUTHORITY.UNAVAILABLE; it is never treated as "enabled".
 */
export async function readActiveProfileSnapshot(
  db: ProfileReader,
): Promise<ActiveProfileSnapshot | null> {
  try {
    const state = await db.release_control_state.findUnique({
      where: { id: STATE_ROW_ID },
      select: { active_manifest_id: true },
    });
    if (!state?.active_manifest_id) return null;
    const row = await db.release_profile_manifests.findUnique({
      where: { manifest_id: state.active_manifest_id },
      select: {
        manifest_id: true,
        tenant_ids: true,
        operation_ids: true,
        effective_from: true,
        effective_to: true,
      },
    });
    return row ?? null;
  } catch {
    throw new DomainException(
      ErrorCode.RELEASE_AUTHORITY_UNAVAILABLE,
      'Release authority is unavailable.',
    );
  }
}
