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
  schoolMember,
} from './approver-grants-read.helper';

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
    if (!rows.some((row) => row.principal_id === personId))
      return rows.length === 0
        ? 'APPROVER_NOT_NAMED_YET'
        : 'APPROVER_NOT_NAMED';
    // A nomination outlives a departure; approval does not (FR-022).
    return (await schoolMember(
      this.prisma,
      tenantId,
      schoolOrInstitutionId,
      personId,
    ))
      ? 'NAMED_APPROVER'
      : 'APPROVER_NOT_NAMED';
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

  /** Nobody approves their own work (feature-30 FR-028). The consuming module
   * supplies every author from its own record; unknown authorship is not clear.
   */
  async requireNamedApproverForWork(
    schoolOrInstitutionId: string,
    family: string,
    approverId: string,
    authorIds: readonly string[],
    at = new Date(),
  ) {
    if (authorIds.length === 0 || authorIds.some((id) => !id.trim()))
      this.refuse('APPROVER_WORK_AUTHOR_UNKNOWN', 'Author of the work unknown');
    const approver = approverId.toLowerCase();
    if (authorIds.some((id) => id.toLowerCase() === approver))
      this.refuse('APPROVER_OWN_WORK', 'Nobody approves their own work');
    await this.requireNamedApprover(
      schoolOrInstitutionId,
      family,
      approverId,
      at,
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
    at = new Date(),
  ) {
    const code = await this.decision(
      schoolOrInstitutionId,
      family,
      personId,
      at,
    );
    if (code !== 'NAMED_APPROVER')
      this.refuse(
        code,
        code === 'APPROVER_NOT_NAMED_YET'
          ? 'No approver named yet'
          : 'Named approver required',
      );
  }
}
