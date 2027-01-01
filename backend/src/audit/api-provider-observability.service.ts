import { Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import {
  currentEvidencePublication,
  evidenceLinkDigest,
} from './operation-evidence-publication.helper';
import { ProductionSignalService } from './production-signal.service';
import {
  ABUSE_BUDGET_CONFIG,
  budgetConfigStatus,
} from '../common/abuse-budget/abuse-budget.config';
import {
  artifactDigest,
  evaluateCompletionChain,
  type ArtifactBinding,
  type ChainLinkKind,
  type EvidenceKind,
  type EvidenceLink,
} from './api-provider-observability.helper';
import type { ApiProviderObservabilityEvidenceQueryDto } from './dto/api-provider-observability.dto';
import { buildArtifactBinding } from './operator-evidence/build-identity.helper';

/** Evidence links per operation are bounded; more is itself a defect. */
export const MAX_LINKS_PER_OPERATION = 64;

/**
 * Feature 55 FR-009..FR-013 - control-plane evidence read and signal snapshot.
 *
 * `operation_evidence_links` is a CONTROL-PLANE table (closed catalogue class
 * OPERATION_EVIDENCE): it holds opaque operation ids, references and artifact
 * digests only, no tenant records, so it carries no tenant_id. Reads are
 * keyset-paginated (at most 100 operations) and every verdict comes from the
 * deterministic evaluator, never from a stored "done" flag.
 */
@Injectable()
export class ApiProviderObservabilityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly signals: ProductionSignalService,
    @Optional() private readonly config: ConfigService = new ConfigService(),
  ) {}

  currentBinding(): ArtifactBinding | null {
    return buildArtifactBinding(this.config);
  }

  async listOperationEvidence(
    query: ApiProviderObservabilityEvidenceQueryDto,
    now = new Date(),
  ) {
    const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
    const operations = await this.prisma.operation_evidence_links.findMany({
      where: query.after ? { operation_id: { gt: query.after } } : {},
      select: { operation_id: true },
      distinct: ['operation_id'],
      orderBy: { operation_id: 'asc' },
      take: limit + 1,
    });
    const page = operations.slice(0, limit).map((o) => o.operation_id);
    const rows = page.length
      ? await this.prisma.operation_evidence_links.findMany({
          where: {
            operation_id: { in: page },
            OR: [
              { publication: { is: currentEvidencePublication(now) } },
              { operator_record: { is: { successor: { is: null } } } },
            ],
          },
          select: {
            id: true,
            publication: { select: { link_digest: true } },
            operator_record: { select: { link_digest: true } },
            operation_id: true,
            link_kind: true,
            evidence_kind: true,
            declared_evidence_kinds: true,
            reference: true,
            artifact_digest: true,
          },
          orderBy: [{ operation_id: 'asc' }, { id: 'asc' }],
          take: page.length * (MAX_LINKS_PER_OPERATION + 1),
        })
      : [];
    const binding = this.currentBinding();
    const data = page.map((operationId) => {
      const own = rows.filter((r) => r.operation_id === operationId);
      const links: EvidenceLink[] = own
        .slice(0, MAX_LINKS_PER_OPERATION)
        .filter(
          (r) =>
            (r.publication ?? r.operator_record)?.link_digest ===
            evidenceLinkDigest(r),
        )
        .map((r) => ({
          operationId: r.operation_id,
          linkKind: r.link_kind as ChainLinkKind,
          evidenceKind: (r.evidence_kind as EvidenceKind | null) ?? null,
          declaredEvidenceKinds: r.declared_evidence_kinds,
          reference: r.reference,
          artifactDigest: r.artifact_digest,
        }));
      const verdict = evaluateCompletionChain(operationId, links, binding);
      if (own.length > MAX_LINKS_PER_OPERATION) {
        verdict.completion = 'incomplete';
        verdict.reasons = [...verdict.reasons, 'link_bound_exceeded'].sort();
      }
      if (verdict.completion === 'incomplete')
        this.signals.record('evidence_incomplete_total');
      return {
        operation_id: verdict.operationId,
        acceptance: verdict.acceptance,
        completion: verdict.completion,
        links: verdict.links,
        evidence: verdict.evidence,
        reasons: verdict.reasons,
      };
    });
    return {
      data,
      next_cursor: operations.length > limit ? page[page.length - 1] : null,
      artifact_bound: artifactDigest(binding) !== null,
      activates: false as const,
      pagination: 'LIVE_KEYSET' as const,
    };
  }

  signalSnapshot() {
    return {
      ...this.signals.snapshot(),
      budget_config_status: budgetConfigStatus(ABUSE_BUDGET_CONFIG),
      budget_config_version: ABUSE_BUDGET_CONFIG.version,
    };
  }
}
