import {
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  OPERATION_EVIDENCE_COLLECTORS,
  evidencePublicationUnavailable,
  requireSomeCollector,
  type EvidenceCollectorActor,
  type OperationEvidenceCollectors,
} from './operation-evidence-publication.helper';

/** Allowlisted projection: no digests and no scope columns. */
export function publicationView(row: {
  id: string;
  result: string;
  collector_id: string;
  producer_id: string;
  supersedes_id: string | null;
  reason_reference: string;
  provenance_reference: string;
  effective_from: Date;
  effective_to: Date;
}) {
  return {
    id: row.id,
    result: row.result,
    collector_id: row.collector_id,
    producer_id: row.producer_id,
    supersedes_id: row.supersedes_id,
    reason_reference: row.reason_reference,
    provenance_reference: row.provenance_reference,
    effective_from: row.effective_from,
    effective_to: row.effective_to,
  };
}

/** A school's own publications, for its named collectors only (FR-017). */
@Injectable()
export class OperationEvidencePublicationReader {
  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(OPERATION_EVIDENCE_COLLECTORS)
    private readonly collectors?: OperationEvidenceCollectors,
  ) {}

  async list(
    actor: EvidenceCollectorActor,
    query: { limit?: number; cursor?: string },
  ) {
    if (!this.collectors) evidencePublicationUnavailable();
    await requireSomeCollector(this.collectors, actor.schoolId, actor.userId);
    const scope = {
      tenant_id: actor.tenantId,
      organization_id: actor.schoolId,
    };
    const member = await this.prisma.profiles.findFirst({
      where: { ...scope, id: actor.userId },
      select: { id: true },
    });
    if (
      !member ||
      !(await this.collectors.isNamedApprover(
        actor.schoolId,
        'operation_evidence_collection',
        actor.userId,
      ))
    ) {
      new Logger('OperationEvidencePublication').warn(
        'Evidence collection denied',
      );
      throw new ForbiddenException({
        code: 'OPERATION_EVIDENCE_COLLECTOR_REQUIRED',
      });
    }
    const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
    const rows = await this.prisma.operation_evidence_publications.findMany({
      where: { ...scope, ...(query.cursor && { id: { gt: query.cursor } }) },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const data = rows.slice(0, limit).map(publicationView);
    const more = rows.length > limit;
    return {
      data,
      has_more: more,
      next_cursor: more ? data[data.length - 1].id : null,
      pagination: 'LIVE_KEYSET' as const,
    };
  }
}
