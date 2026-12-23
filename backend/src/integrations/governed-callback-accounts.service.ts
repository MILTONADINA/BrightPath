/**
 * Feature 55 GR-05 (audit J139): the product writer of provider callback
 * accounts. Two named platform operators draft and publish a route; nothing is
 * taken from a callback, and the record holds key references only.
 */
import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { refusal } from '../release-control/governed/governed.errors';
import {
  PLATFORM_OPERATOR_AUTHORITY,
  PlatformOperatorAuthority,
  REFUSING_PLATFORM_OPERATOR,
} from '../release-control/governed/governed.ports';
import { GovernedRecords } from '../release-control/governed/governed-records.service';
import { requireOperator } from '../release-control/governed/platform-record-authority';
import type { DraftCallbackAccountDto } from './dto/governed-callback-accounts.dto';
import {
  CALLBACK_ACCOUNT_FAMILY as FAMILY,
  CallbackAccountContent,
  callbackRouteKey,
  isCallbackAccountContent,
} from './governed-callback-routes.helper';
import { storedContent } from '../release-control/governed/governed.content';
import { assertCallbackRouteAdmissible } from './governed-callback-scope.helper';

/** The tenant and school a route is for. A request names them in its path. */
export interface CallbackRouteTarget {
  tenantId: string;
  organizationId?: string;
}

@Injectable()
export class ProviderCallbackAccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: GovernedRecords,
    @Optional()
    @Inject(PLATFORM_OPERATOR_AUTHORITY)
    private readonly operators: PlatformOperatorAuthority = REFUSING_PLATFORM_OPERATOR,
  ) {}

  async draft(
    actorId: string,
    intentId: string,
    target: CallbackRouteTarget,
    dto: DraftCallbackAccountDto,
  ) {
    await requireOperator(this.operators, actorId, FAMILY, 'draft');
    const content: CallbackAccountContent = {
      providerOperation: dto.providerOperation,
      environment: dto.environment,
      providerAccountRef: dto.providerAccountRef,
      tenantId: target.tenantId,
      organizationId: target.organizationId ?? null,
      keyRefs: [...dto.keyRefs],
      enabled: dto.enabled,
    };
    const recordKey = callbackRouteKey(
      dto.providerOperation,
      dto.environment,
      dto.providerAccountRef,
    );
    return this.records.draft(
      {
        scope: 'platform',
        family: FAMILY,
        recordKey,
        content: { ...content },
        actorId,
        intentId,
      },
      () => assertCallbackRouteAdmissible(this.prisma, recordKey, content),
    );
  }

  async publish(actorId: string, intentId: string, draftId: string) {
    await requireOperator(this.operators, actorId, FAMILY, 'publish');
    return this.records.publish(
      { scope: 'platform', family: FAMILY, draftId, actorId, intentId },
      async (tx, draft) => {
        // Re-checked at the publication instant: another route may have won.
        await assertCallbackRouteAdmissible(
          tx,
          draft.record_key,
          storedContent(draft.content, isCallbackAccountContent),
        );
      },
    );
  }

  async list(actorId: string, query: { limit?: number; after?: string }) {
    if (!(await this.operators.isNamedOperator(actorId, FAMILY, 'draft')))
      throw refusal('GOVERNED_OPERATOR_NOT_NAMED');
    return this.records.list('platform', FAMILY, query);
  }
}
