import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { decideActivation, establishTcb } from '../common/release-tcb.helper';
import {
  ReleaseAction,
  STATE_ROW_ID,
  commitActivation,
  findReplay,
  projectReceipt,
  writeReceipt,
} from './release-control.helper';
import {
  loadApprovedBootPolicy,
  loadTrustedKeyRegistry,
  observeTcb,
  releaseRequestDigest,
  RELEASE_SIGNER_QUORUM,
} from './release-control-runtime.helper';
import type { ReleaseDisableStateService } from './release-disable-state.service';
import {
  evaluateActivationPreconditions,
  TYPED_OFFLINE_BOUND_ROWS,
} from './release-activation-preconditions.helper';
import type { ReleaseControlActivateDto } from './dto/release-control.dto';

/** What `ReleaseControlService` passes to its activation/rollback transition. */
export interface ReleaseTransitionDeps {
  prisma: PrismaService;
  disableState: ReleaseDisableStateService;
  catalogue: readonly CatalogueEntry[];
}

/**
 * Feature 39 FR-015 activation and rollback of `ReleaseControlService`: fails
 * closed until an approved boot policy and trusted key registry exist (FR-011,
 * FR-013) and the FR-014 activation preconditions hold.
 */
export async function transitionRelease(
  deps: ReleaseTransitionDeps,
  action: ReleaseAction,
  dto: ReleaseControlActivateDto,
  actorUserId: string,
) {
  const digest = releaseRequestDigest(action, dto);
  const replay = await findReplay(deps.prisma, dto.intent_id, action, digest);
  if (replay) return releaseReplayed(replay);
  const base = {
    intent_id: dto.intent_id,
    action,
    request_digest: digest,
    actor_user_id: actorUserId,
    manifest_id: dto.manifest_id,
  };
  const [manifest, state] = await Promise.all([
    deps.prisma.release_profile_manifests.findUnique({
      where: { manifest_id: dto.manifest_id },
      select: {
        manifest_id: true,
        generation: true,
        signer_set: true,
        operation_ids: true,
      },
    }),
    deps.prisma.release_control_state.findUnique({
      where: { id: STATE_ROW_ID },
    }),
  ]);
  const policy = loadApprovedBootPolicy();
  const tcb = policy
    ? establishTcb(policy, observeTcb())
    : {
        established: false,
        faults: [],
        product_operations_available: false,
        disable_path_available: true,
        reconciliation_available: true,
      };
  const keys = loadTrustedKeyRegistry();
  const signers = manifest?.signer_set ?? [];
  const verdict = decideActivation({
    tcb,
    key_registry_available: keys.size > 0,
    all_keys_known: signers.length > 0 && signers.every((k) => keys.has(k)),
    valid_signatures: signers.filter((k) => keys.has(k)).length,
    quorum: RELEASE_SIGNER_QUORUM,
    presented_generation: manifest?.generation ?? -1,
    current_generation: state?.active_generation ?? null,
    state_store_consistent:
      state !== null &&
      state.active_generation === dto.expected_prior_generation,
    audit_receipt_available: state !== null,
  });
  // FR-014 PENDING cells / AC-010 rehearsals / AC-011 signals / FR-013 TCB.
  const rows = deps.catalogue
    .filter((entry) =>
      manifest?.operation_ids?.includes(entry.catalogue_operation_id),
    )
    .map((entry) => entry.requirement_id)
    .filter((row) => row.startsWith('BP-COMMS-'));
  const pre = evaluateActivationPreconditions({
    tcb,
    rows: [...TYPED_OFFLINE_BOUND_ROWS, ...rows],
  });
  if (!manifest || !verdict.allow || !pre.allow) {
    const reasons = [
      ...(manifest ? [] : ['UNKNOWN_MANIFEST']),
      ...pre.reasons,
      ...verdict.denials,
    ];
    const row = await writeReceipt(deps.prisma, {
      ...base,
      result: 'DENIED',
      reasons,
    });
    throw new DomainException(
      ErrorCode.RELEASE_AUTHORITY_UNAVAILABLE,
      'Activation is not available.',
      projectReceipt(row),
    );
  }
  const row = await commitActivation(
    deps.prisma,
    { manifest_id: manifest.manifest_id, generation: manifest.generation },
    dto.expected_prior_generation,
    { ...base, result: 'ACTIVATED', reasons: [] },
  );
  deps.disableState.clearLocal();
  return projectReceipt(row);
}

/** A replayed intent returns, or rethrows, its recorded outcome. */
export function releaseReplayed(row: Parameters<typeof projectReceipt>[0]) {
  if (row.result === 'REFUSED') {
    throw new DomainException(
      ErrorCode.RELEASE_MANIFEST_REFUSED,
      'The release manifest was refused.',
      projectReceipt(row),
    );
  }
  if (row.result === 'DENIED') {
    throw new DomainException(
      ErrorCode.RELEASE_AUTHORITY_UNAVAILABLE,
      'Activation is not available.',
      projectReceipt(row),
    );
  }
  return projectReceipt(row);
}
