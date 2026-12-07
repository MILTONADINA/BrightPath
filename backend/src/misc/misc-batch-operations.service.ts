import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  requiredOrganizationRecordScopeWhere,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import { BatchOperationsQueryDto } from './dto/misc-enrollment.dto';

/**
 * Bulk-enrollment job tracking (batch_operations). Every read and write is
 * predicated on the caller's tenant AND school (INV-AUTHZ-054): a school-scoped
 * caller matches only runs filed under its schools (an unfiled legacy run, a
 * NULL organization_id, matches no school); a tenant-wide caller matches its
 * whole tenant. A run outside that scope answers 404 like an unknown id.
 */
@Injectable()
export class MiscBatchOperationsService {
  constructor(private readonly prisma: PrismaService) {}

  private scopedWhere(
    tenantId: string,
    scope: ActorOrganizationScope,
  ): Prisma.batch_operationsWhereInput {
    return {
      tenant_id: tenantId,
      ...requiredOrganizationRecordScopeWhere(scope),
    };
  }

  async list(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: BatchOperationsQueryDto,
  ) {
    const where = this.scopedWhere(tenantId, scope);
    if (query.type) where.operation_type = query.type;
    if (query.status) where.status = query.status;
    return this.prisma.batch_operations.findMany({
      where,
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async cancel(
    tenantId: string,
    scope: ActorOrganizationScope,
    operationId: string,
  ) {
    const where = { id: operationId, ...this.scopedWhere(tenantId, scope) };
    const existing = await this.prisma.batch_operations.findFirst({
      where,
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
    // The write repeats the full tenant + school + id predicate (never id alone).
    const { count } = await this.prisma.batch_operations.updateMany({
      where: { ...where, status: { in: ['pending', 'processing'] } },
      data: {
        status: 'cancelled',
        completed_at: new Date(),
        updated_at: new Date(),
      },
    });
    if (count === 0) {
      throw new NotFoundException('Batch operation not found');
    }
    return this.prisma.batch_operations.findFirst({ where });
  }
}
