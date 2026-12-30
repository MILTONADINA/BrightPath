import { Inject, Injectable } from '@nestjs/common';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue/release-catalogue.tokens';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ReleaseManifest,
  validateManifest,
} from '../common/release-manifest-validation.helper';
import {
  ReleaseAction,
  STATE_ROW_ID,
  buildManifestContext,
  findReplay,
  manifestDigestOf,
  projectReceipt,
  recordAdmission,
  writeReceipt,
} from './release-control.helper';
import { releaseRequestDigest } from './release-control-runtime.helper';
import { ReleaseDisableStateService } from './release-disable-state.service';
import {
  releaseReplayed,
  transitionRelease,
} from './release-control-transition.helper';
import { listReleaseReceipts } from './release-control-receipts.helper';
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
    const replay = await findReplay(
      this.prisma,
      dto.intent_id,
      'ADMIT',
      digest,
    );
    if (replay) return this.replayed(replay);
    const manifest = dto.manifest as unknown as ReleaseManifest;
    const ctx = await buildManifestContext(
      this.prisma,
      manifest,
      dto.target_tenant_id,
      new Date(),
    );
    const verdict = validateManifest(manifest, ctx);
    const base = {
      intent_id: dto.intent_id,
      action: 'ADMIT' as const,
      request_digest: digest,
      actor_user_id: actorUserId,
    };
    if (!verdict.ok) {
      const reasons = [...new Set(verdict.refusals.map((r) => r.reason))];
      const row = await writeReceipt(this.prisma, {
        ...base,
        result: 'REFUSED',
        reasons,
      });
      throw new DomainException(
        ErrorCode.RELEASE_MANIFEST_REFUSED,
        'The release manifest was refused.',
        projectReceipt(row),
      );
    }
    const row = await recordAdmission(
      this.prisma,
      manifest,
      manifestDigestOf(manifest),
      {
        ...base,
        result: 'ADMITTED',
        reasons: [],
        manifest_id: manifest.manifest_id,
        generation: manifest.generation,
      },
    );
    return projectReceipt(row);
  }

  activate(dto: ReleaseControlActivateDto, actorUserId: string) {
    return this.transition('ACTIVATE', dto, actorUserId);
  }

  rollback(dto: ReleaseControlActivateDto, actorUserId: string) {
    return this.transition('ROLLBACK', dto, actorUserId);
  }

  private transition(
    action: ReleaseAction,
    dto: ReleaseControlActivateDto,
    actorUserId: string,
  ) {
    const { prisma, disableState, catalogue } = this;
    return transitionRelease(
      { prisma, disableState, catalogue },
      action,
      dto,
      actorUserId,
    );
  }

  /** Works without the key registry, manifest store or throttler store. */
  async emergencyDisable(
    dto: ReleaseControlEmergencyDisableDto,
    actorUserId: string,
  ) {
    this.disableState.disableLocally();
    const digest = releaseRequestDigest('EMERGENCY_DISABLE', dto);
    try {
      const replay = await findReplay(
        this.prisma,
        dto.intent_id,
        'EMERGENCY_DISABLE',
        digest,
      );
      if (replay) return { ...projectReceipt(replay), durable: true };
      const row = await this.prisma.$transaction(async (tx) => {
        await tx.release_control_state.update({
          where: { id: STATE_ROW_ID },
          data: {
            emergency_disabled: true,
            disabled_reason: dto.reason,
            version: { increment: 1 },
          },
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
      if (
        error instanceof DomainException ||
        (error as { status?: number }).status === 409
      )
        throw error;
      // Pre-admitted local policy already applied on this instance.
      return {
        intent_id: dto.intent_id,
        action: 'EMERGENCY_DISABLE',
        result: 'DISABLED',
        reasons: ['DURABLE_STORE_UNAVAILABLE'],
        durable: false,
      };
    }
  }

  listReceipts(query: ReleaseControlReceiptQueryDto) {
    return listReleaseReceipts(this.prisma, query);
  }

  private replayed(row: Parameters<typeof projectReceipt>[0]) {
    return releaseReplayed(row);
  }
}
