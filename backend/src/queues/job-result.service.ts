import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { QUEUE_NAMES } from './queue.constants';
import {
  assertReportDeliveryResult,
  ReportDeliveryResult,
} from './report-delivery-result';
import { AppRole } from '../auth/app-roles';
import { assertReportCardClassAccess } from '../academic/report-cards/report-card-class-authz.helper';
import { publicQueueFailureMessage } from './queue-public-error.helper';

export interface ReportJobResult {
  jobId: string;
  status: string;
  result: ReportDeliveryResult | null;
  error: string | null;
}

function persistedResult(payload: unknown): unknown {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return undefined;
  }
  return (payload as Record<string, unknown>).result;
}

function persistedClassId(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return null;
  }
  const value = (payload as Record<string, unknown>).classId;
  return typeof value === 'string' ? value : null;
}

@Injectable()
export class JobResultService {
  constructor(private readonly prisma: PrismaService) {}

  async getReportResult(
    jobId: string,
    tenantId?: string | null,
    userId?: string | null,
    roles: AppRole[] = [],
  ): Promise<ReportJobResult> {
    if (!tenantId || !userId) {
      throw new ForbiddenException('A tenant-scoped caller is required');
    }

    const row = await this.prisma.job_queue.findFirst({
      where: {
        id: jobId,
        tenant_id: tenantId,
        queue: QUEUE_NAMES.REPORT,
        name: 'generate-bulk-reports',
      },
      select: { id: true, status: true, payload: true, last_error: true },
    });
    if (!row) throw new NotFoundException('Report job not found');
    const classId = persistedClassId(row.payload);
    if (!classId) {
      throw new InternalServerErrorException(
        'Report job is missing its class authorization scope',
      );
    }
    await assertReportCardClassAccess(
      this.prisma,
      tenantId,
      classId,
      userId,
      roles,
    );

    if (row.status !== 'completed') {
      return {
        jobId: row.id,
        status: row.status,
        result: null,
        error:
          row.status === 'failed'
            ? publicQueueFailureMessage(row.last_error)
            : null,
      };
    }

    try {
      return {
        jobId: row.id,
        status: row.status,
        result: assertReportDeliveryResult(persistedResult(row.payload)),
        error: null,
      };
    } catch (error) {
      throw new InternalServerErrorException(
        'Completed report job has no durable result',
        { cause: error },
      );
    }
  }
}
