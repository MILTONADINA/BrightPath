import { Inject, Injectable, Scope } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  schoolNamedApprover,
  namedApproverRefused,
  type ApproverDecision,
} from './named-approver-check.helper';
export type { ApproverDecision } from './named-approver-check.helper';

export interface NamedApproverPort {
  isNamedApprover(
    schoolOrInstitutionId: string,
    family: string,
    personId: string,
    at?: Date,
  ): Promise<boolean>;
}
export interface NamedApproverRequest {
  user?: {
    tenant_id?: string | null;
    actorSub?: string;
    impersonationSessionId?: string;
  };
}
export const NAMED_APPROVER = Symbol('NAMED_APPROVER');

/** Bind another module's port with useExisting: NamedApproverService.
 * Tenant is derived from the authenticated request, NEVER from the four port arguments.
 * This check grants no domain action, subject override, or release admission.
 */
@Injectable({ scope: Scope.REQUEST })
export class NamedApproverService implements NamedApproverPort {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(REQUEST) private readonly request: NamedApproverRequest,
  ) {}

  async decision(
    schoolOrInstitutionId: string,
    family: string,
    personId: string,
    at = new Date(),
    tx?: Prisma.TransactionClient,
    expectedTenantId?: string,
  ): Promise<ApproverDecision> {
    const user = this.request.user;
    const tenantId = user?.tenant_id;
    if (
      !tenantId ||
      (expectedTenantId !== undefined && expectedTenantId !== tenantId) ||
      user.actorSub ||
      user.impersonationSessionId ||
      !Number.isFinite(at.getTime())
    )
      return 'APPROVER_NOT_NAMED';
    const { code } = await schoolNamedApprover(tx ?? this.prisma, {
      tenantId,
      organizationId: schoolOrInstitutionId,
      family,
      personId,
      at,
    });
    return code;
  }

  async isNamedApprover(
    schoolOrInstitutionId: string,
    family: string,
    personId: string,
    at = new Date(),
  ) {
    return (
      (await this.decision(schoolOrInstitutionId, family, personId, at)) ===
      'NAMED_APPROVER'
    );
  }

  async requireNamedApprover(
    schoolOrInstitutionId: string,
    family: string,
    personId: string,
    at = new Date(),
    tx?: Prisma.TransactionClient,
    expectedTenantId?: string,
  ) {
    const code = await this.decision(
      schoolOrInstitutionId,
      family,
      personId,
      at,
      tx,
      expectedTenantId,
    );
    if (code !== 'NAMED_APPROVER') namedApproverRefused(code, family);
  }
}
