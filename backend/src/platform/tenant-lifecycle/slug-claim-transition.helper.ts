import type { Prisma } from '@prisma/client';
import { lifecycleRequestDigest } from '../../tenancy-lifecycle/tenancy-lifecycle-intent.helper';
import { readClaimReplay, recordClaimTransition } from './claim-event.helper';
import {
  assertSlugNotHeldElsewhere,
  casSlugClaim,
  expireStaleSlugReservations,
  lockClaimKey,
  projectSlugClaim,
  readOwnSlugClaim,
  slugConflict,
} from './slug-claim.helper';
import type {
  TenancyLifecycleSlugClaimResponseDto,
  TenancyLifecycleSlugTransitionDto,
} from './dto/slug-claim.dto';

type Tx = Prisma.TransactionClient;
type Transition = 'confirm' | 'release';

/** The body of SlugClaimService.transitionInTx (confirm or release one owned claim). */
export async function transitionSlugClaimInTx(
  tx: Tx,
  transition: Transition,
  tenantId: string,
  claimId: string,
  actorUserId: string,
  dto: TenancyLifecycleSlugTransitionDto,
  now: Date,
): Promise<TenancyLifecycleSlugClaimResponseDto> {
  const digest = lifecycleRequestDigest(
    `TENANT_SLUG_${transition.toUpperCase()}`,
    {
      tenant_id: tenantId,
      claim_id: claimId,
    },
  );
  const before = await readOwnSlugClaim(tx, tenantId, claimId);
  await lockClaimKey(tx, 'tenant-slug', [before.slug]);
  await expireStaleSlugReservations(tx, before.slug, now);
  const replay = await readClaimReplay(tx, tenantId, dto.intent_id, digest);
  const current = await readOwnSlugClaim(tx, tenantId, claimId);
  if (replay) return projectSlugClaim(current);

  const target = transition === 'confirm' ? 'confirmed' : 'released';
  if (current.state === target) return projectSlugClaim(current);
  const allowed =
    transition === 'confirm' ? ['reserved'] : ['reserved', 'confirmed'];
  if (!allowed.includes(current.state)) throw slugConflict();
  if (transition === 'confirm')
    await assertSlugNotHeldElsewhere(tx, tenantId, current.slug);

  const data =
    transition === 'confirm'
      ? { state: 'confirmed', confirmed_at: now, expires_at: null }
      : { state: 'released', released_at: now };
  if (!(await casSlugClaim(tx, current, data))) {
    return projectSlugClaim(await readOwnSlugClaim(tx, tenantId, claimId));
  }
  await recordClaimTransition(tx, {
    tenantId,
    actorUserId,
    kind: 'slug',
    claimId,
    transition,
    intentId: dto.intent_id,
    digest,
  });
  return projectSlugClaim(await readOwnSlugClaim(tx, tenantId, claimId));
}
