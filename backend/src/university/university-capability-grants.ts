import { ForbiddenException, Injectable } from '@nestjs/common';
import type { TertiaryOfferingCapability } from '../common/capabilities/tertiary-offering.capabilities';
import { isGrantHolderOnly } from '../auth/role-grants/school-grant-door.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';

/** Feature 88 capabilities, and the one that publishes a programme catalogue. */
export type UniversityCapability =
  TertiaryOfferingCapability | 'tertiary.programme.publish';

/**
 * Resolves whether the actor holds a tertiary capability for one exact school.
 * OWNER-GRANT-001: no grant source exists yet, so the bound implementation
 * denies everything and a capability-gated operation refuses. Tests bind a
 * granting source to prove the allowed path.
 */
export abstract class TertiaryCapabilityGrants {
  abstract has(
    context: UniversityAuthorizationContext,
    capability: UniversityCapability,
    organizationId: string,
  ): Promise<boolean>;
}

@Injectable()
export class DenyAllTertiaryCapabilityGrants extends TertiaryCapabilityGrants {
  has(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

/** Throws a coded 403 unless the capability is granted for the school. */
export async function requireTertiaryCapability(
  grants: TertiaryCapabilityGrants,
  context: UniversityAuthorizationContext,
  capability: UniversityCapability,
  organizationId: string,
  code: string,
): Promise<void> {
  if (await grants.has(context, capability, organizationId)) return;
  throw new ForbiddenException({
    code,
    message: `The ${capability} capability is not granted for this school`,
  });
}

/**
 * Whether a person whom no role admitted, only the route's stored-grant door,
 * still holds that capability here. Asked again at the write.
 */
export async function holdsByGrantAlone(
  grants: TertiaryCapabilityGrants,
  context: UniversityAuthorizationContext,
  capability: UniversityCapability,
  organizationId: string,
): Promise<boolean> {
  return (
    isGrantHolderOnly(context.roleRows) &&
    (await grants.has(context, capability, organizationId))
  );
}
