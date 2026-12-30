import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type {
  NamedLifecycleEndDto,
  NamedLifecycleIntentDto,
  NamedLifecyclePageQueryDto,
} from '../approver-grants/named-lifecycle.dto';
import {
  intentDigest,
  type NamedLifecycleActor,
} from '../approver-grants/named-lifecycle.helper';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { PrismaService } from '../prisma/prisma.service';
import type { SecurityRetentionPolicyDraftDto } from './dto/security-retention-policy.dto';

import {
  FAMILY,
  draftIn,
  endIn,
  listDraftsIn,
  listIn,
  publishIn,
  type SchoolScope,
} from './security-retention-policy-records.helper';

/**
 * Draft by one person the school named for `security.retention_policy`, publish
 * and end by a different named person. Every row is predicated on tenant and
 * school; versions are append-only.
 */
@Injectable()
export class SecurityRetentionPolicyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: NamedApproverService,
  ) {}

  draft(actor: NamedLifecycleActor, dto: SecurityRetentionPolicyDraftDto) {
    const digest = intentDigest('draft', dto);
    return this.inSchool(actor, dto.organization_id, (tx, scope) =>
      draftIn(tx, scope, actor, dto, digest),
    );
  }

  publish(
    actor: NamedLifecycleActor,
    draftId: string,
    organizationId: string,
    dto: NamedLifecycleIntentDto,
  ) {
    const digest = intentDigest('publish', { ...dto, draftId });
    return this.inSchool(actor, organizationId, (tx, scope) =>
      publishIn(tx, scope, this.approvers, actor, draftId, dto, digest),
    );
  }

  end(
    actor: NamedLifecycleActor,
    policyId: string,
    organizationId: string,
    dto: NamedLifecycleEndDto,
  ) {
    const digest = intentDigest('end', { ...dto, policyId });
    return this.inSchool(actor, organizationId, (tx, scope) =>
      endIn(tx, scope, actor, policyId, dto, digest),
    );
  }

  list(actor: NamedLifecycleActor, query: NamedLifecyclePageQueryDto) {
    return this.inSchool(actor, query.organization_id, (tx, scope) =>
      listIn(tx, scope, query),
    );
  }

  listDrafts(actor: NamedLifecycleActor, query: NamedLifecyclePageQueryDto) {
    return this.inSchool(actor, query.organization_id, (tx, scope) =>
      listDraftsIn(tx, scope, query),
    );
  }

  /** The named-approver check runs first, inside the writing transaction. */
  private inSchool<T>(
    actor: NamedLifecycleActor,
    organizationId: string,
    effect: (tx: Prisma.TransactionClient, scope: SchoolScope) => Promise<T>,
  ): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      await this.approvers.requireNamedApproverInTransaction(
        tx,
        actor.tenantId,
        organizationId,
        FAMILY,
        actor.actorId,
      );
      return effect(tx, {
        tenant_id: actor.tenantId,
        organization_id: organizationId,
      });
    });
  }
}
