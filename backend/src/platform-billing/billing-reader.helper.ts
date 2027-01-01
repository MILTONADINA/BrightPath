import { ForbiddenException } from '@nestjs/common';
import type { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { PLATFORM_BILLING_PERIOD_READ } from '../common/capabilities/authority-sources.capabilities';

/**
 * BPR-1: the signed roster names the person for the billing read and their
 * stored platform grant is live. Asked before any billing or name row is read.
 */
export async function assertBillingReader(
  sources: Pick<AuthoritySourceResolver, 'holdsAsOperator'>,
  principalId: string,
): Promise<void> {
  if (
    !(await sources.holdsAsOperator(principalId, PLATFORM_BILLING_PERIOD_READ))
  )
    throw new ForbiddenException('Platform billing authority required');
}
