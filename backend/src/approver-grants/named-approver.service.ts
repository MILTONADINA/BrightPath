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
import { activePerson, nominations } from './approver-grants-read.helper';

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
    const school = await this.prisma.organizations.findFirst({
      where: {
        id: schoolOrInstitutionId,
        tenant_id: tenantId,
        type: 'school',
        is_active: true,
        archived_at: null,
      },
      select: { id: true },
    });
    if (!school || !(await activePerson(this.prisma, tenantId, personId)))
      return 'APPROVER_NOT_NAMED';
    const rows = await nominations(this.prisma, {
      tenantId,
      organizationId: schoolOrInstitutionId,
      family,
      at,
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
  ) {
    const code = await this.decision(
      schoolOrInstitutionId,
      family,
      personId,
      at,
    );
    if (code !== 'NAMED_APPROVER') {
      new Logger('NamedApprover').warn(`approval denied: ${code}`);
      throw new ForbiddenException({
        code,
        message:
          code === 'APPROVER_NOT_NAMED_YET'
            ? 'No approver named yet'
            : 'Named approver required',
      });
    }
  }
}
