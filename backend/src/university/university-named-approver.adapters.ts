import { Inject, Injectable } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import type { Prisma } from '@prisma/client';
import {
  NamedApproverService,
  type NamedApproverRequest,
} from '../approver-grants/named-approver.service';
import { databaseNow } from '../approver-grants/approver-grants-clock.helper';
import { nominations } from '../approver-grants/approver-grants-read.helper';
import { namedApproverRefused } from '../approver-grants/named-approver-check.helper';
import { PolicyApproverPort } from './examination-policies/policy-approver.port';
import type { PolicyFamily } from './examination-policies/policy-values.helper';
import { QualificationApproverPort } from './qualifications/qualification-authority.helper';

interface PortCall {
  organizationId: string;
  family: string;
  personId: string;
  tenantId?: string;
  tx?: Prisma.TransactionClient;
}

/** Both university ports answer through the shared approver adapter: database
 * clock, school grant lock and membership of exactly this school. The caller's
 * transaction is required and must be read committed.
 */
async function admit(
  approvers: NamedApproverService,
  request: NamedApproverRequest,
  { organizationId, family, personId, tenantId, tx }: PortCall,
): Promise<true> {
  // A write that rests on this answer must hold the lock until it commits.
  if (!tenantId || !tx) namedApproverRefused('APPROVER_NOT_NAMED', family);
  const user = request.user;
  // The port names the tenant it is writing in; it must be the caller's own.
  if (
    !user?.tenant_id ||
    tenantId !== user.tenant_id ||
    user.actorSub ||
    user.impersonationSessionId
  )
    namedApproverRefused('APPROVER_NOT_NAMED', family);
  const code = await approvers.decision(organizationId, family, personId, tx);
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

@Injectable()
export class ResearchPolicyNamedApprover extends PolicyApproverPort {
  constructor(
    private readonly approvers: NamedApproverService,
    @Inject(REQUEST) private readonly request: NamedApproverRequest,
  ) {
    super();
  }
  isNamedApprover(
    organizationId: string,
    family: PolicyFamily,
    personId: string,
    tenantId?: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    return admit(this.approvers, this.request, {
      organizationId,
      family,
      personId,
      tenantId,
      tx,
    });
  }
}

@Injectable()
export class QualificationNamedApprover extends QualificationApproverPort {
  constructor(
    private readonly approvers: NamedApproverService,
    @Inject(REQUEST) private readonly request: NamedApproverRequest,
  ) {
    super();
  }
  isNamedApprover(
    organizationId: string,
    family: string,
    personId: string,
    tenantId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    return admit(this.approvers, this.request, {
      organizationId,
      family,
      personId,
      tenantId,
      tx,
    });
  }
}
