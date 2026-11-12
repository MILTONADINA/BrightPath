import { Injectable } from '@nestjs/common';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  captureBatch,
  processPendingChunk,
} from './finance-obligation-batch-write.helper';
import { FinanceObligationPayerSource } from './finance-obligation-payer.helper';
import {
  listBatchItems,
  loadScopedBatch,
  toBatchResponse,
} from './finance-obligation-read.helper';
import type {
  FinanceObligationBatchCreateDto,
  FinanceObligationItemListQueryDto,
} from './finance-obligation-batch.dto';

/**
 * FR-019 / US-19.3: issue one learner obligation cohort from one published,
 * frozen fee-policy version. The cohort is frozen at capture; each item is
 * ZERO_OR_ONE by its own intent id and decided in its own transaction, so a
 * crash after an invoice commits and a resumed run still yield exactly one
 * invoice per item, with the unfinished items listed. Issuing never settles.
 */
@Injectable()
export class FinanceObligationBatchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly payers: FinanceObligationPayerSource,
  ) {}

  async create(
    tenantId: string,
    scope: ActorOrganizationScope,
    actorId: string,
    dto: FinanceObligationBatchCreateDto,
  ) {
    const actor = { tenantId, scope, actorId };
    const batch = await captureBatch(this.prisma, this.payers, actor, dto);
    await processPendingChunk(this.prisma, actor, batch);
    return this.read(tenantId, scope, batch.id);
  }

  /** Continue an interrupted batch; decided items are never redone. */
  async resume(
    batchId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    actorId: string,
  ) {
    const batch = await loadScopedBatch(this.prisma, tenantId, scope, batchId);
    await processPendingChunk(this.prisma, { tenantId, scope, actorId }, batch);
    return this.read(tenantId, scope, batchId);
  }

  async read(tenantId: string, scope: ActorOrganizationScope, batchId: string) {
    const batch = await loadScopedBatch(this.prisma, tenantId, scope, batchId);
    return toBatchResponse(this.prisma, tenantId, batch);
  }

  async items(
    batchId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    query: FinanceObligationItemListQueryDto,
  ) {
    const batch = await loadScopedBatch(this.prisma, tenantId, scope, batchId);
    return listBatchItems(this.prisma, tenantId, batch, query);
  }
}
