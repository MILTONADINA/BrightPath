import type { PrismaService } from '../prisma/prisma.service';
import {
  allowedNextReleaseActivationStates,
  isReleaseActivationState,
  pickCurrentReleaseActivation,
} from './release-activation-states';
import type { ReleaseAuthorityVerifier } from './release-activation-ports';
import { resolveExecutableReleaseOperations } from './release-activation-admission.helper';
import { toActivationSummary } from './release-activation-response.helper';
import type { DurableProcessReleaseProfileDto } from './dto/release-activation.dto';

/**
 * BP-RELEASE-ACTIVATION-001 profile read, called by
 * ReleaseActivationService.getProfile after its capability check.
 */
export async function readReleaseActivationProfile(
  prisma: PrismaService,
  verifier: ReleaseAuthorityVerifier,
  profileId: string,
): Promise<DurableProcessReleaseProfileDto> {
  // Control-plane closed class: release activations carry no tenant; the
  // profile id is the full scope and the read is bounded.
  const rows = await prisma.release_activations.findMany({
    where: { profile_id: profileId },
    orderBy: [{ updated_at: 'desc' }, { id: 'desc' }],
    take: 25,
  });
  const current = pickCurrentReleaseActivation(rows);
  const operations = await resolveExecutableReleaseOperations(
    prisma,
    verifier,
    profileId,
  );
  const state =
    current && isReleaseActivationState(current.state) ? current.state : null;
  return {
    profile_id: profileId,
    state,
    manifest_digest: current?.manifest_digest ?? null,
    receipt_id: current?.receipt_id ?? null,
    operations,
    allowed_next_states: state
      ? [...allowedNextReleaseActivationStates(state)]
      : [],
    activations: rows.map(toActivationSummary),
  };
}
