import { Prisma } from '@prisma/client';
import { lockPlatformProfile } from '../auth/role-grants/platform-profile-lock.helper';
import { deriveCredentialChannel } from '../auth/web-credentials/credential-channel';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ReplayView } from '../common/interceptors/idempotency.interceptor';
import { requestGrantPrincipalId } from '../common/request-identity';

function denied(): never {
  throw new DomainException(
    ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED,
    'This lifecycle operation is not granted',
  );
}

export async function lockCurrentOwner(
  tx: Prisma.TransactionClient,
  tenant: string,
  actor: string,
) {
  // Invitation acceptance takes the profile lock. Also fence an UPDATE ending
  // this exact record. Never use transaction_timestamp() from before the wait.
  if (!(await lockPlatformProfile(tx, actor))) denied();
  const locked = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT id FROM public.tenant_owner_records
    WHERE tenant_id = ${tenant}::uuid AND owner_person_id = ${actor}::uuid
      AND ended_at IS NULL FOR UPDATE`);
  if (locked.length !== 1) denied();
  const current = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT id FROM public.tenant_owner_records
    WHERE tenant_id = ${tenant}::uuid AND owner_person_id = ${actor}::uuid
      AND id = ${locked[0].id}::uuid AND ended_at IS NULL AND recorded_at <= clock_timestamp()`);
  if (current.length !== 1) denied();
}

// PurposeElevationInterceptor checks this purpose before idempotency only on BFF.
export const ownerReplay: ReplayView = async (
  prisma,
  tenant,
  cached,
  context,
) => {
  const request = context?.switchToHttp().getRequest<RoleScopedRequest>();
  if (!request || !tenant || deriveCredentialChannel(request) !== 'BFF_SESSION')
    denied();
  const actor = requestGrantPrincipalId(request);
  await prisma.$transaction((tx) => lockCurrentOwner(tx, tenant, actor));
  return cached;
};
