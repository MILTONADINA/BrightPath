import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  NotImplementedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  BatchOperationsQueryDto,
  CreateBatchOperationDto,
} from './dto/misc-enrollment.dto';

/** Bulk-enrollment job tracking (batch_operations). Tenant from caller. */
@Injectable()
export class MiscBatchOperationsService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }
    return profile.tenant_id;
  }

  async list(userId: string, query: BatchOperationsQueryDto) {
    const tenantId = await this.resolveTenant(userId);
    const where: Prisma.batch_operationsWhereInput = { tenant_id: tenantId };
    if (query.type) where.operation_type = query.type;
    if (query.status) where.status = query.status;
    return this.prisma.batch_operations.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  /**
   * F0955 — this used to INSERT a `pending` batch_operations row and return it,
   * which the portal renders as "Batch Operation Queued / Operation has been
   * scheduled for processing". Nothing consumes that row: repository-wide there
   * is no worker, cron, database trigger, or edge function that claims pending
   * batch_operations or reads the client records parked in `error_details` — the
   * only other production writes are this service's own list and cancel. The
   * requested enrollment / promotion / transfer / withdrawal therefore never
   * happened, and the caller was told it had been scheduled.
   *
   * Queued success must not be reported without a runnable job, so this fails
   * closed and names the endpoints that DO apply the change. Restore the create
   * only together with a durable job enqueued in the same transaction and an
   * idempotent worker with progress, failure, and cancellation fencing.
   */
  async create(userId: string, dto: CreateBatchOperationDto) {
    // Tenant resolution stays first so a caller with no tenant still gets the
    // same 403 it always did instead of this diagnostic.
    await this.resolveTenant(userId);
    throw new NotImplementedException(
      `Batch "${dto.type}" operations are not processed: no worker consumes ` +
        'batch_operations. Apply the change with POST /enrollments/bulk-students, ' +
        'POST /enrollments/batch-promote, POST /enrollments/batch-withdraw or ' +
        'POST /enrollments/:id/transfer, which run synchronously.',
    );
  }

  async cancel(userId: string, operationId: string) {
    const tenantId = await this.resolveTenant(userId);
    const existing = await this.prisma.batch_operations.findFirst({
      where: { id: operationId, tenant_id: tenantId },
      select: { id: true, status: true },
    });
    if (!existing) {
      throw new NotFoundException('Batch operation not found');
    }
    if (existing.status !== 'pending' && existing.status !== 'processing') {
      throw new BadRequestException(
        `Cannot cancel a batch operation in status "${existing.status}"`,
      );
    }
    return this.prisma.batch_operations.update({
      where: { id: operationId },
      data: {
        status: 'cancelled',
        completed_at: new Date(),
        updated_at: new Date(),
      },
    });
  }
}
