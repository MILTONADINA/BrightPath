import { Injectable } from '@nestjs/common';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { exactMoney } from '../finance-collection-intent.helper';
import { assertSchoolInScope } from './finance-collection-audit.helper';
import { assertDueRule, listFeeItems } from './finance-fee-item-rules.helper';
import {
  createDigest,
  createFeeItemInTx,
  replayFeeItemIntent,
  supersedeDigest,
  supersedeFeeItemInTx,
  withFeeItemSchoolLock,
} from './finance-fee-item-write.helper';
import type {
  FinanceFeeItemCreateDto,
  FinanceFeeItemListQueryDto,
  FinanceFeeItemSupersedeDto,
} from './finance-fee-item.dto';

/**
 * FR-014 / US-19.1: a fee item is a versioned, exactly scoped record. A change
 * appends a superseding version under compare-and-set; amount, name, grade and
 * scope are never edited in place, and an item behind an issued obligation
 * cannot change. Writes for one school serialise on one advisory lock, each
 * intent is ZERO_OR_ONE, and the audit fact commits in the same transaction
 * (FR-003, FR-004).
 */
@Injectable()
export class FinanceFeeItemService {
  constructor(private readonly prisma: PrismaService) {}

  // async: a scope or input refusal is a rejected promise, never a
  // synchronous throw escaping the caller's await chain.
  async create(
    tenantId: string,
    scope: ActorOrganizationScope,
    actorId: string,
    dto: FinanceFeeItemCreateDto,
  ) {
    assertSchoolInScope(scope, dto.organization_id);
    exactMoney(dto.amount);
    assertDueRule(dto.due_rule, dto.due_offset);
    const digest = createDigest(dto);
    const actor = { tenantId, scope, actorId };
    return withFeeItemSchoolLock(
      this.prisma,
      tenantId,
      dto.organization_id,
      async (tx) =>
        (await replayFeeItemIntent(tx, actor, dto.intent_id, digest)) ??
        createFeeItemInTx(tx, actor, dto, digest),
    );
  }

  async supersede(
    id: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    actorId: string,
    dto: FinanceFeeItemSupersedeDto,
  ) {
    assertSchoolInScope(scope, dto.organization_id);
    exactMoney(dto.amount);
    assertDueRule(dto.due_rule, dto.due_offset);
    const digest = supersedeDigest(id, dto);
    const actor = { tenantId, scope, actorId };
    return withFeeItemSchoolLock(
      this.prisma,
      tenantId,
      dto.organization_id,
      async (tx) =>
        (await replayFeeItemIntent(tx, actor, dto.intent_id, digest)) ??
        supersedeFeeItemInTx(tx, actor, id, dto, digest),
    );
  }

  list(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: FinanceFeeItemListQueryDto,
  ) {
    return listFeeItems(this.prisma, tenantId, scope, query);
  }
}
