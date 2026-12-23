import { Inject, Injectable } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import type { Prisma } from '@prisma/client';
import { databaseNow } from '../approver-grants/approver-grants-clock.helper';
import { schoolNamedApprover } from '../approver-grants/named-approver-check.helper';
import {
  NamedApproverService,
  type NamedApproverRequest,
} from '../approver-grants/named-approver.service';
import { PrismaService } from '../prisma/prisma.service';
import type {
  AssignmentApproverFamily,
  AssignmentApproverPort,
} from './assignment-approver.port';

/** The port bound to the shared approver adapter: tenant of the authenticated
 * request, no impersonation, exact school, membership, database clock and, with
 * the writer's transaction, the school grant lock (feature-30 FR-022, FR-026).
 * A self-issued or second-factor nomination does not approve here.
 */
@Injectable()
export class AssignmentNamedApprover implements AssignmentApproverPort {
  constructor(
    private readonly approvers: NamedApproverService,
    private readonly prisma: PrismaService,
    @Inject(REQUEST) private readonly request: NamedApproverRequest,
  ) {}

  async isNamedApprover(
    organizationId: string,
    family: AssignmentApproverFamily,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    const tenantId = this.request.user?.tenant_id;
    if (
      !tenantId ||
      !(await this.approvers.isNamedApprover(
        organizationId,
        family,
        personId,
        tx,
      ))
    )
      return false;
    const client = tx ?? this.prisma;
    const at = await databaseNow(client);
    if (!at) return false;
    const { grant } = await schoolNamedApprover(client, {
      tenantId,
      organizationId,
      family,
      personId,
      at,
    });
    return grant !== null;
  }
}
