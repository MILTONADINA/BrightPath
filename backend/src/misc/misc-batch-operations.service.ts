import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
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

  async create(userId: string, dto: CreateBatchOperationDto) {
    const tenantId = await this.resolveTenant(userId);
    const records = dto.records ?? [];
    return this.prisma.batch_operations.create({
      data: {
        tenant_id: tenantId,
        operation_type: dto.type,
        entity_type: dto.type,
        status: 'pending',
        total_records: records.length,
        processed_records: 0,
        failed_records: 0,
        error_details: records as unknown as Prisma.InputJsonValue,
        started_by: userId,
      },
    });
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
