import { Inject, Injectable, Logger } from '@nestjs/common';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { isUniqueViolation } from '../../cohort-profiles/cohort-profiles-schema';
import { writeControlAudit } from '../../cohort-profiles/control-plane-audit.helper';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import { releaseRequestDigest } from '../../release-control/release-control-runtime.helper';
import type {
  RecordReleaseEvidenceDto,
  ReleaseEvidenceRecordDto,
} from './record-release-evidence.dto';
import {
  RELEASE_EVIDENCE_PRODUCER_AUTHORITY,
  type ReleaseEvidenceProducerAuthority,
} from './release-evidence-producer.port';
import {
  assertSupersedable,
  assertWellFormed,
  lineageConflict,
  RECORD_SELECT,
  recordView,
  releaseBinding,
  replayOrRefuse,
} from './release-evidence-record.helper';

/**
 * Feature 80 FR-023 / FR-024: the only production writer of release_evidence.
 * PLATFORM_CONTROL_PLANE data (no tenant column): the scope is the producer
 * authority's decision. It appends; nothing here updates or deletes.
 */
@Injectable()
export class ReleaseEvidenceRecordService {
  private readonly logger = new Logger(ReleaseEvidenceRecordService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(RELEASE_EVIDENCE_PRODUCER_AUTHORITY)
    private readonly authority: ReleaseEvidenceProducerAuthority,
  ) {}

  async record(
    req: AuthenticatedRequest,
    dto: RecordReleaseEvidenceDto,
  ): Promise<ReleaseEvidenceRecordDto> {
    // Authority first: a refused caller learns nothing about releases or records.
    const producer = await this.authority.authorise(req);
    if (!producer) {
      this.logger.warn('release_evidence_record_denied_total');
      throw new DomainException(
        ErrorCode.SECURITY_CAPABILITY_DENIED,
        'Not permitted',
      );
    }
    assertWellFormed(dto);
    const digest = releaseRequestDigest('release.evidence.record', { ...dto });
    const replay = await this.byIntent(dto.intent_id);
    if (replay) return replayOrRefuse(replay, digest, producer);

    const { catalogue_digest } = await releaseBinding(this.prisma, dto);
    const { supersedes_id } = dto;
    if (supersedes_id)
      await assertSupersedable(
        this.prisma,
        { ...dto, supersedes_id },
        catalogue_digest,
      );
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.release_evidence.create({
          data: {
            release_manifest_digest: dto.release_manifest_digest,
            artifact_digest: dto.artifact_digest,
            catalogue_digest,
            surface: dto.surface,
            tree_hash: dto.tree_hash,
            kind: dto.kind,
            result: dto.result,
            population_count: dto.population_count,
            recorded_by: producer.producerId,
            recorded_by_kind: producer.producerKind,
            intent_id: dto.intent_id,
            request_digest: digest,
            supersedes_id: supersedes_id ?? null,
          },
          select: RECORD_SELECT,
        });
        await writeControlAudit(tx, {
          action: 'release.evidence.recorded',
          resource_type: 'release_evidence',
          resource_id: row.id,
          outcome_code: 'RECORDED',
          actor_id: producer.producerId,
          details: { kind: dto.kind, result: dto.result },
        });
        return recordView(row);
      });
    } catch (error) {
      const lineage =
        error instanceof Error &&
        error.message.includes('release evidence lineage');
      if (!lineage && !isUniqueViolation(error)) throw error;
      const winner = await this.byIntent(dto.intent_id);
      if (winner) return replayOrRefuse(winner, digest, producer);
      throw lineageConflict();
    }
  }

  private byIntent(intentId: string) {
    return this.prisma.release_evidence.findUnique({
      where: { intent_id: intentId },
      select: RECORD_SELECT,
    });
  }
}
