import { Injectable, Inject, forwardRef } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { CreateRefundDto } from './dto/create-refund.dto';
import { CreateFullRefundDto } from './dto/create-full-refund.dto';
import { RefundsQueryService } from './refunds-query.service';
import { RefundsWorkflowService } from './refunds-workflow.service';
import { softDeleteRefund } from './refund-row-lock.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { createManualRefundRequest } from './refund-create.helper';

@Injectable()
export class RefundsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => AuditService))
    private readonly auditService: AuditService,
    private readonly query: RefundsQueryService,
    private readonly workflow: RefundsWorkflowService,
  ) {}

  findAll(
    tenantId: string,
    filters?: { status?: string; take?: number; after?: string },
    actorScope?: ActorOrganizationScope,
  ) {
    return this.query.findAll(tenantId, filters, actorScope);
  }

  findOne(id: string, tenantId: string, actorScope?: ActorOrganizationScope) {
    return this.query.findOne(id, tenantId, actorScope);
  }

  /**
   * Create a refund request for an existing payment.
   */
  async create(
    tenantId: string,
    requestedBy: string,
    dto: CreateRefundDto,
    actorScope?: ActorOrganizationScope,
    operationKey?: string,
  ) {
    return createManualRefundRequest(
      this.prisma,
      tenantId,
      requestedBy,
      dto,
      actorScope,
      operationKey,
    );
  }

  /** Create a full refund using locked, current reversal headroom. */
  async createFull(
    tenantId: string,
    requestedBy: string,
    dto: CreateFullRefundDto,
    actorScope?: ActorOrganizationScope,
    operationKey?: string,
  ) {
    return createManualRefundRequest(
      this.prisma,
      tenantId,
      requestedBy,
      dto,
      actorScope,
      operationKey,
    );
  }

  /**
   * Approve a pending refund.
   */
  approve(
    id: string,
    tenantId: string,
    approverId: string,
    actorScope?: ActorOrganizationScope,
  ) {
    return this.workflow.approve(id, tenantId, approverId, actorScope);
  }

  /**
   * Reject a pending refund.
   */
  reject(
    id: string,
    tenantId: string,
    approverId: string,
    reason?: string,
    actorScope?: ActorOrganizationScope,
  ) {
    return this.workflow.reject(id, tenantId, approverId, reason, actorScope);
  }

  /**
   * Process an approved refund.
   */
  process(
    id: string,
    tenantId: string,
    processedBy: string,
    actorScope?: ActorOrganizationScope,
  ) {
    return this.workflow.process(id, tenantId, processedBy, actorScope);
  }

  /**
   * Soft-delete a refund.
   */
  async softDelete(
    id: string,
    tenantId: string,
    deletedBy: string,
    actorScope?: ActorOrganizationScope,
  ) {
    const updated = await softDeleteRefund(
      this.prisma,
      id,
      tenantId,
      actorScope,
    );

    await this.auditService.logAwait({
      tenantId,
      userId: deletedBy,
      action: 'DELETE',
      resourceType: 'Refund',
      resourceId: id,
      changes: { action: 'soft_delete' },
    });
    return updated;
  }
}
