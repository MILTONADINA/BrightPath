import { Inject, Injectable } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  NamedApproverService,
  type NamedApproverRequest,
} from '../approver-grants/named-approver.service';
import { databaseNow } from '../approver-grants/approver-grants-clock.helper';
import { nominations } from '../approver-grants/approver-grants-read.helper';
import {
  namedApproverRefused,
  requireSchoolNamedApprover,
} from '../approver-grants/named-approver-check.helper';
import { PolicyApproverPort } from './examination-policies/policy-approver.port';
import type { PolicyFamily } from './examination-policies/policy-values.helper';
import { QualificationApproverPort } from './qualifications/qualification-authority.helper';

/** The port names the tenant it is writing in; it must be the caller's own. */
function requireCallerTenant(
  request: NamedApproverRequest,
  tenantId: string,
  family: string,
): void {
  const user = request.user;
  if (
    !user?.tenant_id ||
    tenantId !== user.tenant_id ||
    user.actorSub ||
    user.impersonationSessionId
  )
    namedApproverRefused('APPROVER_NOT_NAMED', family);
}

/** Bound to the shared approver adapter: database clock, school grant lock and
 * school membership. The caller's transaction must be read committed.
 */
@Injectable()
export class ResearchPolicyNamedApprover extends PolicyApproverPort {
  constructor(
    private readonly approvers: NamedApproverService,
    @Inject(REQUEST) private readonly request: NamedApproverRequest,
  ) {
    super();
  }
  async isNamedApprover(
    organizationId: string,
    family: PolicyFamily,
    personId: string,
    tenantId?: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    // A write that rests on this answer must hold the lock until it commits.
    if (!tenantId || !tx) namedApproverRefused('APPROVER_NOT_NAMED', family);
    requireCallerTenant(this.request, tenantId, family);
    const code = await this.approvers.decision(
      organizationId,
      family,
      personId,
      tx,
    );
    if (code !== 'NAMED_APPROVER') namedApproverRefused(code, family);
    // A self-issued or second-factor nomination does not approve here. The
    // adapter's decision above already holds the school grant lock.
    const at = await databaseNow(tx);
    if (!at) namedApproverRefused('APPROVER_NOT_NAMED', family);
    const usable = (
      await nominations(tx, { tenantId, organizationId, family, at })
    ).filter(
      (row) =>
        row.granted_by !== row.principal_id && row.mfa_condition === 'NONE',
    );
    if (!usable.some((row) => row.principal_id === personId))
      namedApproverRefused(
        usable.length === 0 ? 'APPROVER_NOT_NAMED_YET' : 'APPROVER_NOT_NAMED',
        family,
      );
    return true;
  }
}

/** Not yet on the shared adapter: its writers are serializable, which the
 * adapter refuses. Refuses without a school-named grant.
 */
@Injectable()
export class QualificationNamedApprover extends QualificationApproverPort {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(REQUEST) private readonly request: NamedApproverRequest,
  ) {
    super();
  }
  async isNamedApprover(
    organizationId: string,
    family: string,
    personId: string,
    tenantId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    requireCallerTenant(this.request, tenantId, family);
    await requireSchoolNamedApprover(tx ?? this.prisma, {
      tenantId,
      organizationId,
      family,
      personId,
      at: new Date(),
    });
    return true;
  }
}
