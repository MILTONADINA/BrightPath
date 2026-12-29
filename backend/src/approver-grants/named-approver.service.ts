import {
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  Scope,
} from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import type { Prisma } from '@prisma/client';
import { lockPersonDuties } from '../auth/person-duty-lock.helper';
import { isImpersonatedRequest } from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';
import { approverOperation } from './approver-families';
import { holdsForbiddenDuty } from './approver-grants-duty.helper';
import * as idRules from './approver-grants-ids.helper';
import { checkedIds } from './approver-grants-ids.helper';
import {
  assertTransaction,
  databaseNow,
  lockApproverSchool,
} from './approver-grants-clock.helper';
import {
  activePerson,
  anyUsableNominee,
  nominations,
  schoolMember,
} from './approver-grants-read.helper';

/** No method takes a time: the database clock decides (feature-30 FR-026).
 * A consumer that writes on the answer MUST pass its own transaction.
 */
export interface NamedApproverPort {
  isNamedApprover(
    schoolOrInstitutionId: string,
    family: string,
    personId: string,
    tx?: Prisma.TransactionClient,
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
export type ApproverDecision =
  'NAMED_APPROVER' | 'APPROVER_NOT_NAMED_YET' | 'APPROVER_NOT_NAMED';

/** Bind another module's port with useExisting: NamedApproverService.
 * Tenant is derived from the authenticated request, NEVER from the port arguments.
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
    tx?: Prisma.TransactionClient,
  ): Promise<ApproverDecision> {
    approverOperation(family);
    if (tx !== undefined) assertTransaction(tx);
    const user = this.request.user;
    const ids = checkedIds(user?.tenant_id, schoolOrInstitutionId, personId);
    if (!ids || isImpersonatedRequest(this.request))
      return 'APPROVER_NOT_NAMED';
    const { tenantId, schoolId, personId: who } = ids;
    // Lock first, so a revocation or a new duty in flight is committed before
    // anything is read: the school, then the person (FR-026, FR-037).
    if (tx) {
      await lockApproverSchool(tx, tenantId, schoolId);
      await lockPersonDuties(tx, tenantId, ids.personId);
    }
    const client = tx ?? this.prisma;
    const at = await databaseNow(client);
    if (!at) return 'APPROVER_NOT_NAMED';
    const school = await client.organizations.findFirst({
      where: {
        id: schoolId,
        tenant_id: tenantId,
        type: 'school',
        is_active: true,
        archived_at: null,
      },
      select: { id: true },
    });
    if (!school || !(await activePerson(client, tenantId, ids.personId)))
      return 'APPROVER_NOT_NAMED';
    const held = { tenantId, organizationId: schoolId, family, at };
    const rows = await nominations(client, held);
    if (rows.some((row) => row.principal_id === ids.personId))
      // A nomination outlives a departure or a forbidden duty given later;
      // approval does not (FR-022, FR-037).
      return (await schoolMember(client, tenantId, schoolId, who, at)) &&
        !(await holdsForbiddenDuty(client, {
          ...held,
          personId: ids.personId,
        }))
        ? 'NAMED_APPROVER'
        : 'APPROVER_NOT_NAMED';
    // "Not named yet" when nobody named could still approve (FR-027).
    return (await anyUsableNominee(
      client,
      tenantId,
      schoolId,
      rows.map((row) => row.principal_id),
      at,
    ))
      ? 'APPROVER_NOT_NAMED'
      : 'APPROVER_NOT_NAMED_YET';
  }

  async isNamedApprover(
    schoolOrInstitutionId: string,
    family: string,
    personId: string,
    tx?: Prisma.TransactionClient,
  ) {
    return (
      (await this.decision(schoolOrInstitutionId, family, personId, tx)) ===
      'NAMED_APPROVER'
    );
  }

  /** Nobody approves their own work (feature-30 FR-028). The consuming module
   * supplies every author from its own record; unknown authorship is not clear.
   */
  async requireNamedApproverForWork(
    schoolOrInstitutionId: string,
    family: string,
    approverId: string,
    authorIds: readonly string[],
    tx?: Prisma.TransactionClient,
  ) {
    if (authorIds.length === 0 || authorIds.some((id) => !id?.trim()))
      this.refuse('APPROVER_WORK_AUTHOR_UNKNOWN', 'Author of the work unknown');
    if (idRules.isAuthor(approverId, authorIds))
      this.refuse('APPROVER_OWN_WORK', 'Nobody approves their own work');
    await this.requireNamedApprover(
      schoolOrInstitutionId,
      family,
      approverId,
      tx,
    );
  }

  /** The form for a write that rests on the answer (feature-30 FR-033): it has
   * no answer without the writing transaction.
   */
  async requireNamedApproverInTransaction(
    tx: Prisma.TransactionClient,
    tenantId: string,
    schoolOrInstitutionId: string,
    family: string,
    personId: string,
  ) {
    assertTransaction(tx);
    if (!idRules.sameTenant(tenantId, this.request.user?.tenant_id))
      this.refuse('APPROVER_NOT_NAMED', 'Named approver required');
    await this.requireNamedApprover(
      schoolOrInstitutionId,
      family,
      personId,
      tx,
    );
  }

  private refuse(code: string, message: string): never {
    new Logger('NamedApprover').warn(`approval denied: ${code}`);
    throw new ForbiddenException({ code, message });
  }

  async requireNamedApprover(
    schoolOrInstitutionId: string,
    family: string,
    personId: string,
    tx?: Prisma.TransactionClient,
  ) {
    const code = await this.decision(
      schoolOrInstitutionId,
      family,
      personId,
      tx,
    );
    // Code and message are what reach a screen: the error filter drops details.
    if (code !== 'NAMED_APPROVER')
      this.refuse(
        code,
        code === 'APPROVER_NOT_NAMED_YET'
          ? 'No approver named yet. Invite a person and name them as an approver.'
          : 'Named approver required',
      );
  }
}
