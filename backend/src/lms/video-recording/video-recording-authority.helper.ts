import { Inject, Injectable } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  evaluateVideoOperation,
  type VideoOperationVerdict,
  type VideoProviderProfileFacts,
} from '../../common/graph-lms-video-provider-policy-helper';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import type { RecordingCapability } from './video-recording.capability-refs';

/** Injection token: where a recording capability grant comes from. */
export const VIDEO_RECORDING_CAPABILITY_GRANTS = Symbol(
  'VIDEO_RECORDING_CAPABILITY_GRANTS',
);

/** Injection token: the admitted `record` operation projection (FR-001). */
export const VIDEO_RECORDING_OPERATION_SOURCE = Symbol(
  'VIDEO_RECORDING_OPERATION_SOURCE',
);

/**
 * Returns the schools in which the caller holds exactly this capability
 * (`tenantWide` for a tenant-wide grant), or null when held nowhere.
 */
export interface VideoRecordingCapabilityGrantSource {
  grantedScope(
    tenantId: string,
    actorId: string,
    capability: RecordingCapability,
  ): Promise<ActorOrganizationScope | null>;
}

/**
 * Returns the `lms_video_provider_profiles` facts for the `record` operation,
 * projected from the admitted signed release profile (ADR-007), or null.
 */
export interface VideoRecordingOperationSource {
  recordOperationFacts(
    tenantId: string,
  ): Promise<VideoProviderProfileFacts | null>;
}

/** OWNER-GRANT-001 is open: every recording capability is denied. */
export class NoVideoRecordingCapabilityGrants
  implements VideoRecordingCapabilityGrantSource
{
  grantedScope(): Promise<ActorOrganizationScope | null> {
    return Promise.resolve(null);
  }
}

/**
 * OWNER-PROVIDER-001 / O-72-1 / LB-08: no provider and no recording in release
 * 1, so no release profile lists `record`. The verdict is therefore disabled.
 */
export class NoAdmittedRecordingOperation
  implements VideoRecordingOperationSource
{
  recordOperationFacts(): Promise<VideoProviderProfileFacts | null> {
    return Promise.resolve(null);
  }
}

/** The single refusal every recording start/consent/publish denial answers. */
export function recordingNotAuthorized(
  message: string,
  details?: Record<string, unknown>,
): DomainException {
  return new DomainException(
    ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED,
    message,
    details,
  );
}

/** Unknown, foreign-tenant, foreign-school and ungranted lessons look alike. */
export function lessonNotFound(): DomainException {
  return new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Lesson not found');
}

/**
 * Capability and operation authority for recording transitions. Holds no
 * domain data; the store helper predicates every row by tenant, school and
 * lesson after this decides which schools are in scope.
 */
@Injectable()
export class VideoRecordingAuthority {
  constructor(
    @Inject(VIDEO_RECORDING_CAPABILITY_GRANTS)
    private readonly grants: VideoRecordingCapabilityGrantSource,
    @Inject(VIDEO_RECORDING_OPERATION_SOURCE)
    private readonly operation: VideoRecordingOperationSource,
  ) {}

  /** FR-001 `record` verdict; evaluated before any domain read. */
  async recordOperation(tenantId: string): Promise<VideoOperationVerdict> {
    const facts = await this.operation.recordOperationFacts(tenantId);
    return evaluateVideoOperation('record', facts);
  }

  /** Throws RECORDING_NOT_AUTHORIZED unless `record` is enabled. */
  async assertRecordOperationEnabled(tenantId: string): Promise<void> {
    const verdict = await this.recordOperation(tenantId);
    if (!verdict.enabled) {
      throw recordingNotAuthorized('Recording is not available.');
    }
  }

  /** The scope in which the caller holds the capability, or null. */
  scopeFor(
    tenantId: string,
    actorId: string,
    capability: RecordingCapability,
  ): Promise<ActorOrganizationScope | null> {
    return this.grants.grantedScope(tenantId, actorId, capability);
  }

  /** Union of the scopes for any of the capabilities (never widens a grant). */
  async scopeForAny(
    tenantId: string,
    actorId: string,
    capabilities: readonly RecordingCapability[],
  ): Promise<ActorOrganizationScope | null> {
    let tenantWide = false;
    const ids = new Set<string>();
    let any = false;
    for (const capability of capabilities) {
      const scope = await this.scopeFor(tenantId, actorId, capability);
      if (!scope) continue;
      any = true;
      tenantWide = tenantWide || scope.tenantWide;
      scope.organizationIds.forEach((id) => ids.add(id));
    }
    return any ? { tenantWide, organizationIds: [...ids] } : null;
  }
}
