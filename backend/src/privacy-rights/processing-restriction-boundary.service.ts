import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  RestrictionExceptionKind,
  RestrictionVerdict,
  RestrictionView,
  restrictionBoundary,
} from './rights-fulfilment.helper';
import { PrivacyActor } from './privacy-rights-scope.helper';
import { PrivacyCheckRestrictionDto } from './dto/privacy-restriction.dto';

type ExceptionRow = {
  kind: RestrictionExceptionKind;
  ref: string;
  operation: string;
};

/**
 * Feature 83 FR-017 / US-83.10: the effective stop boundary. Dependent jobs and
 * provider adapters call `admitted` before processing a subject; the query is
 * tenant-predicated and bounded, and the verdict comes from the pure
 * restrictionBoundary policy.
 */
@Injectable()
export class ProcessingRestrictionBoundaryService {
  constructor(private readonly prisma: PrismaService) {}

  /** The stop boundary for one subject's dependent processing (tenant-scoped). */
  async admitted(
    tenantId: string,
    subjectRef: string,
    job: PrivacyCheckRestrictionDto,
    at: Date = new Date(),
  ): Promise<RestrictionVerdict> {
    const rows = await this.prisma.processing_restrictions.findMany({
      where: {
        tenant_id: tenantId,
        subject_ref: subjectRef,
        purpose: job.purpose,
        effective_from: { lte: at },
        OR: [{ lifted_at: null }, { lifted_at: { gt: at } }],
      },
      select: {
        id: true,
        purpose: true,
        data_classes: true,
        effective_from: true,
        lifted_at: true,
        exceptions: true,
      },
      orderBy: { created_at: 'asc' },
      take: 100,
    });
    const views: RestrictionView[] = rows.map((r) => ({
      id: r.id,
      purpose: r.purpose,
      dataClasses: r.data_classes,
      effectiveFrom: r.effective_from,
      liftedAt: r.lifted_at,
      exceptions: (Array.isArray(r.exceptions)
        ? r.exceptions
        : []) as unknown as ExceptionRow[],
    }));
    return restrictionBoundary(views, {
      operation: job.operation,
      purpose: job.purpose,
      dataClasses: job.data_classes,
      at,
    });
  }

  /**
   * Handler-facing check: the same tenant-wide boundary, answered as a bare
   * proceed/stop so a school-scoped handler learns no other school's row id.
   */
  async check(actor: PrivacyActor, dto: PrivacyCheckRestrictionDto) {
    const verdict = await this.admitted(actor.tenantId, dto.subject_ref, dto);
    return { proceed: verdict.proceed };
  }
}
