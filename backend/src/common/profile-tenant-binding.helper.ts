import type { Prisma } from '@prisma/client';

/** INV-TENANCY-027: intent declaration, not authorization; callers own the proof. */
export async function declareProfileTenantBinding(
  tx: Pick<Prisma.TransactionClient, '$executeRaw'>,
  reason:
    | 'invitation_accept'
    | 'provisioning_create'
    | 'tenant_onboarding'
    | 'deprovision'
    | 'gdpr_erasure',
): Promise<void> {
  // Transaction-local: a pooled connection cannot lend this reason to a later request.
  await tx.$executeRaw`SELECT set_config('app.tenant_bind_reason', ${reason}, true)`;
}
