import { Inject, Injectable } from '@nestjs/common';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue/release-catalogue.tokens';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { TYPED_OFFLINE_BOUND_ROWS } from './release-activation-preconditions.helper';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ReleaseManifest,
  validateManifest,
} from '../common/release-manifest-validation.helper';
import { decideActivation, establishTcb } from '../common/release-tcb.helper';
import {
  ReleaseAction,
  STATE_ROW_ID,
  buildManifestContext,
  commitActivation,
  findReplay,
  manifestDigestOf,
  projectReceipt,
  recordAdmission,
  writeReceipt,
} from './release-control.helper';
import {
  loadApprovedBootPolicy,
  loadTrustedKeyRegistry,
  observeTcb,
  releaseRequestDigest,
  RELEASE_SIGNER_QUORUM,
} from './release-control-runtime.helper';
import { ReleaseDisableStateService } from './release-disable-state.service';
import { evaluateActivationPreconditions } from './release-activation-preconditions.helper';
import {
  ReleaseControlActivateDto,
  ReleaseControlAdmitManifestDto,
  ReleaseControlEmergencyDisableDto,
  ReleaseControlReceiptQueryDto,
} from './dto/release-control.dto';

/**
 * Feature 39 FR-015: operator-only release-control operations (admission,
 * activation, rollback, emergency disable). Each is idempotent by intent_id
 * (ZERO_OR_ONE) and audited atomically by its receipt. Activation and
 * rollback fail closed until an approved boot policy and trusted key
 * registry exist (FR-011, FR-013); the emergency disable never depends on
 * them.
 */
@Injectable()
export class ReleaseControlService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly disableState: ReleaseDisableStateService,
    @Inject(RELEASE_CATALOGUE_ENTRIES_TOKEN)
    private readonly catalogue: readonly CatalogueEntry[] = RELEASE_CATALOGUE_ENTRIES,
  ) {}

  async admit(dto: ReleaseControlAdmitManifestDto, actorUserId: string) {
    const digest = releaseRequestDigest('ADMIT', dto);
    const replay = await findReplay(this.prisma, dto.intent_id, 'ADMIT', digest);
    if (replay) return this.replayed(replay);
    const manifest = dto.manifest as unknown as ReleaseManifest;
    const ctx = await buildManifestContext(this.prisma, manifest, dto.target_tenant_id, new Date());
    const verdict = validateManifest(manifest, ctx);
    const base = { intent_id: dto.intent_id, action: 'ADMIT' as const, request_digest: digest, actor_user_id: actorUserId };
    if (!verdict.ok) {
      const reasons = [...new Set(verdict.refusals.map((r) => r.reason))];
      const row = await writeReceipt(this.prisma, { ...base, result: 'REFUSED', reasons });
      throw new DomainException(ErrorCode.RELEASE_MANIFEST_REFUSED, 'The release manifest was refused.', projectReceipt(row));
    }
    const row = await recordAdmission(this.prisma, manifest, manifestDigestOf(manifest), {
      ...base,
      result: 'ADMITTED',
      reasons: [],
      manifest_id: manifest.manifest_id,
      generation: manifest.generation,
    });
    return projectReceipt(row);
  }

  activate(dto: ReleaseControlActivateDto, actorUserId: string) {
    return this.transition('ACTIVATE', dto, actorUserId);
  }

  rollback(dto: ReleaseControlActivateDto, actorUserId: string) {
    return this.transition('ROLLBACK', dto, actorUserId);
  }

  private async transition(action: ReleaseAction, dto: ReleaseControlActivateDto, actorUserId: string) {
    const digest = releaseRequestDigest(action, dto);
    const replay = await findReplay(this.prisma, dto.intent_id, action, digest);
    if (replay) return this.replayed(replay);
    const base = { intent_id: dto.intent_id, action, request_digest: digest, actor_user_id: actorUserId, manifest_id: dto.manifest_id };
    const [manifest, state] = await Promise.all([
      this.prisma.release_profile_manifests.findUnique({
        where: { manifest_id: dto.manifest_id },
        select: { manifest_id: true, generation: true, signer_set: true, operation_ids: true },
      }),
      this.prisma.release_control_state.findUnique({ where: { id: STATE_ROW_ID } }),
    ]);
    const policy = loadApprovedBootPolicy();
    const tcb = policy
      ? establishTcb(policy, observeTcb())
      : { established: false, faults: [], product_operations_available: false, disable_path_available: true, reconciliation_available: true };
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
      state_store_consistent: state !== null && state.active_generation === dto.expected_prior_generation,
      audit_receipt_available: state !== null,
    });
    // FR-014 PENDING cells / AC-010 rehearsals / AC-011 signals / FR-013 TCB.
    const rows = this.catalogue
      .filter((entry) => manifest?.operation_ids?.includes(entry.catalogue_operation_id))
      .map((entry) => entry.requirement_id)
      .filter((row) => row.startsWith('BP-COMMS-'));
    const pre = evaluateActivationPreconditions({ tcb, rows: [...TYPED_OFFLINE_BOUND_ROWS, ...rows] });
    if (!manifest || !verdict.allow || !pre.allow) {
      const reasons = [...(manifest ? [] : ['UNKNOWN_MANIFEST']), ...pre.reasons, ...verdict.denials];
      const row = await writeReceipt(this.prisma, { ...base, result: 'DENIED', reasons });
      throw new DomainException(ErrorCode.RELEASE_AUTHORITY_UNAVAILABLE, 'Activation is not available.', projectReceipt(row));
    }
    const row = await commitActivation(
      this.prisma,
      { manifest_id: manifest.manifest_id, generation: manifest.generation },
      dto.expected_prior_generation,
      { ...base, result: 'ACTIVATED', reasons: [] },
    );
    this.disableState.clearLocal();
    return projectReceipt(row);
  }

  /** Works without the key registry, manifest store or throttler store. */
  async emergencyDisable(dto: ReleaseControlEmergencyDisableDto, actorUserId: string) {
    this.disableState.disableLocally();
    const digest = releaseRequestDigest('EMERGENCY_DISABLE', dto);
    try {
      const replay = await findReplay(this.prisma, dto.intent_id, 'EMERGENCY_DISABLE', digest);
      if (replay) return { ...projectReceipt(replay), durable: true };
      const row = await this.prisma.$transaction(async (tx) => {
        await tx.release_control_state.update({
          where: { id: STATE_ROW_ID },
          data: { emergency_disabled: true, disabled_reason: dto.reason, version: { increment: 1 } },
        });
        return writeReceipt(tx, {
          intent_id: dto.intent_id,
          action: 'EMERGENCY_DISABLE',
          result: 'DISABLED',
          reasons: [],
          request_digest: digest,
          actor_user_id: actorUserId,
        });
      });
      return { ...projectReceipt(row), durable: true };
    } catch (error) {
      if (error instanceof DomainException || (error as { status?: number }).status === 409) throw error;
      // Pre-admitted local policy already applied on this instance.
      return { intent_id: dto.intent_id, action: 'EMERGENCY_DISABLE', result: 'DISABLED', reasons: ['DURABLE_STORE_UNAVAILABLE'], durable: false };
    }
  }

  async listReceipts(query: ReleaseControlReceiptQueryDto) {
    const limit = Math.min(query.limit ?? 25, 100);
    const rows = await this.prisma.release_admission_receipts.findMany({
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
      select: {
        id: true, intent_id: true, action: true, result: true, reasons: true,
        manifest_id: true, generation: true, request_digest: true, created_at: true,
      },
    });
    const page = rows.slice(0, limit);
    return {
      items: page.map(projectReceipt),
      next_cursor: rows.length > limit ? page[page.length - 1].id : null,
    };
  }

  private replayed(row: Parameters<typeof projectReceipt>[0]) {
    if (row.result === 'REFUSED') {
      throw new DomainException(ErrorCode.RELEASE_MANIFEST_REFUSED, 'The release manifest was refused.', projectReceipt(row));
    }
    if (row.result === 'DENIED') {
      throw new DomainException(ErrorCode.RELEASE_AUTHORITY_UNAVAILABLE, 'Activation is not available.', projectReceipt(row));
    }
    return projectReceipt(row);
  }
}
