import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { PolicyApproverPort } from './examination-policies/policy-approver.port';
import type { PolicyFamily } from './examination-policies/policy-values.helper';
import { QualificationApproverPort } from './qualifications/qualification-authority.helper';

@Injectable()
export class ResearchPolicyNamedApprover extends PolicyApproverPort {
  constructor(private readonly approvers: NamedApproverService) {
    super();
  }
  async isNamedApprover(
    organizationId: string,
    family: PolicyFamily,
    personId: string,
    tenantId?: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    await this.approvers.requireNamedApprover(
      organizationId,
      family,
      personId,
      new Date(),
      tx,
      tenantId,
    );
    return true;
  }
}

@Injectable()
export class QualificationNamedApprover extends QualificationApproverPort {
  constructor(private readonly approvers: NamedApproverService) {
    super();
  }
  async isNamedApprover(
    organizationId: string,
    family: string,
    personId: string,
    tenantId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    await this.approvers.requireNamedApprover(
      organizationId,
      family,
      personId,
      new Date(),
      tx,
      tenantId,
    );
    return true;
  }
}
