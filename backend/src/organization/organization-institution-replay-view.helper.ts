import { ForbiddenException } from '@nestjs/common';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import type { InstitutionSetupCapability } from '../common/capabilities/institution-model-setup.capabilities';
import type { ReplayView } from '../common/interceptors/idempotency.interceptor';
import { requireTenantId } from '../common/require-tenant-id';

type Answer = {
  organization_id: string;
  drafted_by?: string;
  published_by?: string;
};

/**
 * IS-AC5: a stored draft or publication answer passes the same live grant and
 * second-factor read as the act. The person is the one the stored answer names:
 * the interceptor has already bound the replay to that principal.
 */
export const institutionReplayView =
  (capability: InstitutionSetupCapability): ReplayView =>
  async (prisma, tenantId, cached) => {
    const answer = (cached as { data?: Answer }).data ?? (cached as Answer);
    const held = await holdsCapability(
      requireTenantId(tenantId),
      answer.organization_id,
      capability,
      // A publication names its publisher; a draft names only its drafter.
      answer.published_by ?? answer.drafted_by ?? '',
      new Date(),
      prisma,
    );
    if (!held) {
      throw new ForbiddenException(
        'The capability for this operation is not granted.',
      );
    }
    return cached;
  };
