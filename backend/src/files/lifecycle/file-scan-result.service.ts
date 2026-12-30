import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { withNaturalKeyLock } from '../../common/natural-key-lock.helper';
import type {
  DurableProcessScanResultDto,
  DurableProcessScanResultResponseDto,
} from '../dto/durable-process-file-scan.dto';
import { assertFileOperationAdmitted } from './file-lifecycle-admission';
import { FILE_LIFECYCLE_OPERATIONS as OPS } from './file-lifecycle-policy';
import { FileObjectStates } from './file-object-state';
import {
  decideFileScan,
  FileScanHoldReason,
} from './file-scan-decision.helper';
import type { FileScanOutcome } from './file-scanner.adapter';

/** Bound on prior evidence read per object (one scanner, few retries). */
const PRIOR_EVIDENCE_LIMIT = 100;

/**
 * FR-012 machine reconciliation. Reached only through the service-role
 * bearer route. The object is located by its id once, and every subsequent
 * read and write carries the tenant and school the object itself records.
 */
@Injectable()
export class FileScanResultService {
  private readonly logger = new Logger(FileScanResultService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(
    fileId: string,
    dto: DurableProcessScanResultDto,
  ): Promise<DurableProcessScanResultResponseDto> {
    assertFileOperationAdmitted(OPS.SCAN_RESULT);
    const target = await this.prisma.file_objects.findUnique({
      where: { id: fileId },
      select: { id: true, tenant_id: true, organization_id: true },
    });
    if (!target) {
      throw new DomainException(
        ErrorCode.FILE_NOT_FOUND,
        'No such file object.',
      );
    }
    const scope = {
      tenant_id: target.tenant_id,
      organization_id: target.organization_id,
    };

    return withNaturalKeyLock(
      this.prisma,
      'file-scan-object',
      [target.id],
      async (tx) => {
        const object = await tx.file_objects.findFirst({
          where: { id: target.id, ...scope },
          select: { id: true, state: true },
        });
        if (!object) {
          throw new DomainException(
            ErrorCode.FILE_NOT_FOUND,
            'No such file object.',
          );
        }
        const hold = (reason: FileScanHoldReason) => ({
          file_id: object.id,
          state: object.state,
          transitioned: false,
          reason,
        });

        const same = await tx.file_scan_evidence.findFirst({
          where: {
            object_id: object.id,
            ...scope,
            evidence_ref: dto.evidence_ref,
          },
          select: { outcome: true, policy_version: true },
        });
        if (same) {
          const identical =
            same.outcome === dto.outcome &&
            same.policy_version === dto.policy_version;
          if (!identical)
            this.logger.warn('Conflicting scanner evidence replayed');
          return hold(identical ? 'DUPLICATE_RESULT' : 'CONFLICTING_EVIDENCE');
        }

        const prior = await tx.file_scan_evidence.findMany({
          where: {
            object_id: object.id,
            ...scope,
            policy_version: dto.policy_version,
          },
          select: { outcome: true },
          orderBy: { created_at: 'asc' },
          take: PRIOR_EVIDENCE_LIMIT,
        });
        await tx.file_scan_evidence.create({
          data: {
            object_id: object.id,
            ...scope,
            policy_version: dto.policy_version,
            outcome: dto.outcome,
            evidence_ref: dto.evidence_ref,
          },
        });

        const decision = decideFileScan({
          state: object.state,
          outcome: dto.outcome,
          policyVersion: dto.policy_version,
          priorOutcomes: prior.map((row) => row.outcome as FileScanOutcome),
        });
        if (decision.kind === 'hold') return hold(decision.reason);

        const moved = await tx.file_objects.updateMany({
          where: {
            id: object.id,
            ...scope,
            state: FileObjectStates.QUARANTINED,
          },
          data: {
            state: decision.to,
            policy_version: dto.policy_version,
            updated_at: new Date(),
          },
        });
        if (moved.count !== 1) return hold('NOT_QUARANTINED');
        return {
          file_id: object.id,
          state: decision.to,
          transitioned: true,
          reason: null,
        };
      },
    );
  }
}
