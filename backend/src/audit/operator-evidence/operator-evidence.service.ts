/**
 * Feature 55 US-55.5 (J140): a rostered platform operator records one link of
 * an operation's chain for the running build, as a digest and a kind. Control
 * plane: no tenant data is read or written. Append-only; supersede to correct.
 */
import { randomUUID } from 'crypto';
import {
  ForbiddenException,
  Injectable,
  Optional,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '@prisma/client';
import { AuthoritySourceResolver } from '../../auth/role-grants/authority-source.resolver';
import { CohortProfilesAccessService } from '../../cohort-profiles/cohort-profiles-access.service';
import { beforeWrite } from '../../common/errors/before-write.helper';
import { idempotencyFingerprint } from '../../common/idempotency-fingerprint.helper';
import { withNaturalKeyLock } from '../../common/natural-key-lock.helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  evaluateCompletionChain,
  type ChainLinkKind,
  type EvidenceKind,
  type EvidenceLink,
} from '../api-provider-observability.helper';
import { MAX_LINKS_PER_OPERATION } from '../api-provider-observability.service';
import { evidenceLinkDigest } from '../operation-evidence-publication.helper';
import { buildArtifactBinding, buildDigest } from './build-identity.helper';
import type {
  OperatorEvidenceCatalogueQueryDto,
  RecordOperatorEvidenceDto,
} from './operator-evidence.dto';
import {
  assertCatalogued,
  assertSlot,
  operationIds,
  REFERENCE_PREFIX,
  replayed,
  view,
} from './operator-evidence.records.helper';

export const OPERATOR_EVIDENCE_CAPABILITY = 'ops.operation_evidence.record';

@Injectable()
export class OperatorEvidenceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: CohortProfilesAccessService,
    private readonly sources: AuthoritySourceResolver,
    @Optional() private readonly config: ConfigService = new ConfigService(),
  ) {}

  catalogue(query: OperatorEvidenceCatalogueQueryDto) {
    const limit = query.limit ?? 25;
    const ids = operationIds().filter(
      (id) =>
        (!query.after || id > query.after) &&
        (!query.search || id.includes(query.search)),
    );
    const data = ids.slice(0, limit);
    return {
      data,
      next_cursor: ids.length > limit ? data[data.length - 1] : null,
      pagination: 'LIVE_KEYSET' as const,
    };
  }

  async records(operationId: string) {
    assertCatalogued(operationId);
    const links = await this.prisma.operation_evidence_links.findMany({
      where: {
        operation_id: operationId,
        operator_record: { is: { successor: { is: null } } },
      },
      orderBy: [{ recorded_at: 'desc' }, { id: 'asc' }],
      take: MAX_LINKS_PER_OPERATION,
      include: { operator_record: { select: { link_digest: true } } },
    });
    const binding = buildArtifactBinding(this.config);
    const current = buildDigest(this.config);
    const sealed = links.filter(
      (l) => l.operator_record?.link_digest === evidenceLinkDigest(l),
    );
    const chain: EvidenceLink[] = sealed.map((l) => ({
      operationId,
      linkKind: l.link_kind as ChainLinkKind,
      evidenceKind: (l.evidence_kind as EvidenceKind | null) ?? null,
      declaredEvidenceKinds: l.declared_evidence_kinds,
      reference: l.reference,
      artifactDigest: l.artifact_digest,
    }));
    const verdict = evaluateCompletionChain(operationId, chain, binding);
    return {
      operation_id: operationId,
      build_identified: current !== null,
      verdict: {
        operation_id: operationId,
        acceptance: verdict.acceptance,
        completion: verdict.completion,
        links: verdict.links,
        evidence: verdict.evidence,
        reasons: verdict.reasons,
      },
      records: sealed.map((l) => view(l, current)),
    };
  }

  async record(
    actorId: string,
    dto: RecordOperatorEvidenceDto,
    request: unknown,
  ) {
    const { current, evidenceKind } = await beforeWrite(() => {
      assertCatalogued(dto.operation_id);
      const kind = dto.evidence_kind ?? null;
      if ((dto.link_kind === 'evidence') !== (kind !== null))
        throw new UnprocessableEntityException({
          code: 'OPERATION_EVIDENCE_KIND_INVALID',
        });
      const digest = buildDigest(this.config);
      if (digest === null)
        throw new ServiceUnavailableException({
          code: 'OPERATION_EVIDENCE_BUILD_UNIDENTIFIED',
        });
      return Promise.resolve({ current: digest, evidenceKind: kind });
    });
    const requestDigest = idempotencyFingerprint('operator-evidence-v1', {
      actorId,
      operationId: dto.operation_id,
      linkKind: dto.link_kind,
      evidenceKind,
      resultDigest: dto.result_digest,
      supersedesId: dto.supersedes_id ?? null,
    });
    return withNaturalKeyLock(
      this.prisma,
      'operator-evidence',
      [dto.operation_id],
      async (tx) => {
        const prior = await beforeWrite(async () => {
          await this.requireStillAdmitted(tx, actorId, request);
          return replayed(tx, dto, requestDigest, current);
        });
        if (prior) return prior;
        await beforeWrite(() => assertSlot(tx, dto, current));
        const id = randomUUID();
        const now = new Date();
        const link = await tx.operation_evidence_links.create({
          data: {
            id,
            operation_id: dto.operation_id,
            link_kind: dto.link_kind,
            evidence_kind: evidenceKind,
            declared_evidence_kinds: [],
            reference: `${REFERENCE_PREFIX}${dto.result_digest}`,
            artifact_digest: current,
            recorded_at: now,
          },
        });
        await tx.operation_evidence_operator_records.create({
          data: {
            id,
            recorded_by: actorId,
            supersedes_id: dto.supersedes_id ?? null,
            intent_id: dto.intent_id,
            request_digest: requestDigest,
            link_digest: evidenceLinkDigest(link),
            recorded_at: now,
          },
        });
        return { record: view(link, current), replayed: false };
      },
    );
  }

  /** Grant, roster duty and step-up, read again after the lock. */
  private async requireStillAdmitted(
    tx: Prisma.TransactionClient,
    actorId: string,
    request: unknown,
  ): Promise<void> {
    const held = await this.sources.holdsAsOperator(
      actorId,
      OPERATOR_EVIDENCE_CAPABILITY,
      tx,
    );
    if (!held)
      throw new ForbiddenException({ code: 'PROFILE.CAPABILITY.NOT_GRANTED' });
    await this.access.requireStepUp(
      actorId,
      OPERATOR_EVIDENCE_CAPABILITY,
      request,
      tx,
    );
  }
}
