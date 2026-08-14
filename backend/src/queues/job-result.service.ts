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

@Injectable()
export class JobResultService {
  constructor(private readonly prisma: PrismaService) {}

  async getReportResult(
    jobId: string,
    tenantId?: string | null,
  ): Promise<ReportJobResult> {
    if (!tenantId) {
      throw new ForbiddenException('A tenant context is required');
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

    if (row.status !== 'completed') {
      return {
        jobId: row.id,
        status: row.status,
        result: null,
        error: row.status === 'failed' ? row.last_error : null,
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
