import { scopeCoversOrganization } from '../../common/organization-scope.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import { RECORDING_CAPABILITY } from './video-recording.capability-refs';
import {
  recordingNotAuthorized,
  type VideoRecordingAuthority,
} from './video-recording-authority.helper';
import {
  findLessonInScope,
  type RecordingLessonScope,
} from './video-recording-store.helper';

export interface RecordingIdentity {
  readonly tenantId: string;
  readonly actorId: string;
}

/**
 * Current host authority (FR-004): the host capability in the lesson's own
 * school AND being the lesson's scheduling teacher. Either alone is refused;
 * a role title never answers it.
 */
export async function isCurrentHost(
  authority: VideoRecordingAuthority,
  id: RecordingIdentity,
  scope: RecordingLessonScope,
): Promise<boolean> {
  const host = await authority.scopeFor(
    id.tenantId,
    id.actorId,
    RECORDING_CAPABILITY.host,
  );
  return (
    !!host &&
    scopeCoversOrganization(host, scope.organizationId) &&
    scope.hostUserId !== null &&
    scope.hostUserId === id.actorId
  );
}

export async function requireCurrentHost(
  authority: VideoRecordingAuthority,
  id: RecordingIdentity,
  scope: RecordingLessonScope,
): Promise<void> {
  if (!(await isCurrentHost(authority, id, scope))) {
    throw recordingNotAuthorized('Only the current lesson host can do this.');
  }
}

/** Reads the lesson inside the caller's host-capability scope (404 otherwise). */
export async function lessonInHostScope(
  prisma: PrismaService,
  authority: VideoRecordingAuthority,
  id: RecordingIdentity,
  lessonId: string,
): Promise<RecordingLessonScope> {
  const granted = await authority.scopeFor(
    id.tenantId,
    id.actorId,
    RECORDING_CAPABILITY.host,
  );
  return findLessonInScope(prisma, id.tenantId, lessonId, granted);
}

/**
 * Emergency-stop authority: an emergency-stop capability holder in the
 * lesson's school, or the current host. Returns the lesson scope.
 */
export async function lessonForEmergencyStop(
  prisma: PrismaService,
  authority: VideoRecordingAuthority,
  id: RecordingIdentity,
  lessonId: string,
): Promise<RecordingLessonScope> {
  const emergency = await authority.scopeFor(
    id.tenantId,
    id.actorId,
    RECORDING_CAPABILITY.emergencyStop,
  );
  const visible = await authority.scopeForAny(id.tenantId, id.actorId, [
    RECORDING_CAPABILITY.emergencyStop,
    RECORDING_CAPABILITY.host,
  ]);
  const scope = await findLessonInScope(prisma, id.tenantId, lessonId, visible);
  const byHolder =
    !!emergency && scopeCoversOrganization(emergency, scope.organizationId);
  if (!byHolder) await requireCurrentHost(authority, id, scope);
  return scope;
}
