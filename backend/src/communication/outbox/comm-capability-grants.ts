import type { Prisma } from '@prisma/client';
import { inSession } from '../../auth/role-grants/session-second-factor';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { releaseOnStepUp } from '../../common/errors/step-up-refusal.exception';
import { ForbiddenException, Logger } from '@nestjs/common';
import type { CommunicationCapability } from '../../common/capabilities/communication.capabilities';

/**
 * features/feature-09 FR-024 / OWNER-GRANT-001. The grant source answers whether an
 * actor holds one capability for one school. No grant source is decided yet, so the
 * default provider denies every request: a capability-gated operation refuses.
 */
export const COMM_CAPABILITY_GRANTS = Symbol('COMM_CAPABILITY_GRANTS');

export const COMM_CAPABILITY_NOT_GRANTED = 'COMM_CAPABILITY_NOT_GRANTED';

export interface CommCapabilityRequest {
  tenantId: string;
  /** The school the grant is for; null for a tenant-wide operation. */
  organizationId: string | null;
  actorId: string;
  capability: CommunicationCapability;
  resourceRef?: string;
  purpose?: string;
  channel?: string;
  /** True only when this session proved a second factor; never a client value. */
  secondFactorVerified?: boolean;
  /** The caller's session, for the second factor read inside a write. */
  sessionId?: string | null;
}

export interface CommCapabilityGrantSource {
  /** `within`: answer on the writing transaction, the second factor read again. */
  isGranted(
    request: CommCapabilityRequest,
    within?: Prisma.TransactionClient,
  ): Promise<boolean>;
  /** Every school where the actor holds it; absent means none. */
  schoolsGranted?(
    request: Omit<CommCapabilityRequest, 'organizationId'>,
  ): Promise<string[]>;
  /** FR-024.b: whether the actor issues the tenant's named grants. */
  isGrantApprover?(tenantId: string, actorId: string): Promise<boolean>;
}

export class DenyAllCommCapabilityGrants implements CommCapabilityGrantSource {
  isGranted(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

const logger = new Logger('CommCapability');

/** Refuses unless the source grants the capability; a source failure refuses too. */
export async function requireCommCapability(
  source: CommCapabilityGrantSource,
  request: CommCapabilityRequest,
  within?: Prisma.TransactionClient,
): Promise<void> {
  let granted = false;
  try {
    granted = await (within
      ? source.isGranted(request, within)
      : source.isGranted(request));
  } catch (error) {
    // A holder in a session who lacks only the factor is asked for it. Every
    // caller asks before it writes, so the key of the request is released.
    if (
      inSession() &&
      error instanceof DomainException &&
      error.code === ErrorCode.SECURITY_STEP_UP_REQUIRED
    )
      releaseOnStepUp(error);
    granted = false;
  }
  if (granted !== true) {
    logger.warn(`Denied capability ${request.capability}`);
    throw new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED);
  }
}
