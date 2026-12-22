import {
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  Scope,
} from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { approverOperation } from './approver-families';
import {
  activePerson,
  nominations,
  type ApproverClient,
} from './approver-grants-read.helper';
import { lockSchoolGrants } from '../auth/role-grants/role-grant-rules.helper';
import { Prisma } from '@prisma/client';

export type ApproverTransaction = ApproverClient &
  Pick<Prisma.TransactionClient, '$executeRaw' | '$queryRaw'>;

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
export type ApproverDecision =
  'NAMED_APPROVER' | 'APPROVER_NOT_NAMED_YET' | 'APPROVER_NOT_NAMED';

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
    transaction?: ApproverTransaction,
  ): Promise<ApproverDecision> {
    approverOperation(family);
    const user = this.request.user;
    const tenantId = user?.tenant_id;
    if (
      !tenantId ||
      user.actorSub ||
      user.impersonationSessionId ||
      !Number.isFinite(at.getTime())
    )
      return 'APPROVER_NOT_NAMED';
    let evaluatedAt = at;
    if (transaction) {
      // Lock first, then read the database clock: a time captured before the
      // wait would miss a revocation that committed during it.
      await lockSchoolGrants(transaction, tenantId, schoolOrInstitutionId);
      const [clock] = await transaction.$queryRaw<{ now: Date }[]>(
        Prisma.sql`SELECT clock_timestamp() AS now`,
      );
      evaluatedAt = clock.now;
    }
    const client = transaction ?? this.prisma;
    const school = await client.organizations.findFirst({
      where: {
        id: schoolOrInstitutionId,
        tenant_id: tenantId,
        type: 'school',
        is_active: true,
        archived_at: null,
      },
      select: { id: true },
    });
    if (!school || !(await activePerson(client, tenantId, personId)))
      return 'APPROVER_NOT_NAMED';
    const rows = await nominations(client, {
      tenantId,
      organizationId: schoolOrInstitutionId,
      family,
      at: evaluatedAt,
      anyRevocation: transaction !== undefined,
    });
    if (rows.some((row) => row.principal_id === personId))
      return 'NAMED_APPROVER';
    return rows.length === 0 ? 'APPROVER_NOT_NAMED_YET' : 'APPROVER_NOT_NAMED';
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
    transaction?: ApproverTransaction,
  ) {
    const code = await this.decision(
      schoolOrInstitutionId,
      family,
      personId,
      at,
      transaction,
    );
    if (code !== 'NAMED_APPROVER') {
      new Logger('NamedApprover').warn(`approval denied: ${code}`);
      throw new ForbiddenException({
        code,
        message:
          code === 'APPROVER_NOT_NAMED_YET'
            ? 'No approver named yet'
            : 'Named approver required',
        recovery:
          code === 'APPROVER_NOT_NAMED_YET'
            ? { action: 'INVITE_AND_NAME_APPROVER', family }
            : { action: 'CONTACT_NAMED_APPROVER', family },
      });
    }
  }

  /** Domain effects revalidate under the issuer/revoker's school lock. */
  async requireNamedApproverInTransaction(
    transaction: ApproverTransaction,
    tenantId: string,
    schoolOrInstitutionId: string,
    family: string,
    personId: string,
  ) {
    if (tenantId !== this.request.user?.tenant_id) {
      new Logger('NamedApprover').warn('approval denied: tenant mismatch');
      throw new ForbiddenException({ code: 'APPROVER_NOT_NAMED' });
    }
    await this.requireNamedApprover(
      schoolOrInstitutionId,
      family,
      personId,
      new Date(),
      transaction,
    );
  }
}
