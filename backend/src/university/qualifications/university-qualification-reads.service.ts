import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { assertScopeCoversOrganization } from '../../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from '../university-authorization-context.helper';
import {
  QualificationApproverPort,
  requireApprover,
  requireProgramme,
} from './qualification-authority.helper';
import type { QualificationFamily } from './qualification-contract';
import { retryableConflict } from './qualification-policy.helper';

/** Exact and current reads for the named `.read` approver of one family. */
@Injectable()
export class UniversityQualificationReadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvers: QualificationApproverPort,
  ) {}

  async currentPolicy(
    context: UniversityAuthorizationContext,
    organizationId: string,
    family: QualificationFamily,
    programmeId: string,
    now = new Date(),
  ) {
    const where = await this.reader(
      context,
      organizationId,
      family,
      programmeId,
    );
    const row = await this.prisma.university_qualification_policies.findFirst({
      where: { ...where, effective_from: { lte: now } },
      orderBy: { version: 'desc' },
    });
    if (!row || row.effective_to <= now) this.notFound();
    return row;
  }

  async policyVersion(
    context: UniversityAuthorizationContext,
    organizationId: string,
    family: QualificationFamily,
    programmeId: string,
    id: string,
  ) {
    const where = await this.reader(
      context,
      organizationId,
      family,
      programmeId,
    );
    const row = await this.prisma.university_qualification_policies.findFirst({
      where: { ...where, id },
    });
    if (!row) this.notFound();
    return row;
  }

  async factVersion(
    context: UniversityAuthorizationContext,
    organizationId: string,
    family: QualificationFamily,
    programmeId: string,
    id: string,
  ) {
    const where = await this.reader(
      context,
      organizationId,
      family,
      programmeId,
    );
    const row = await this.prisma.university_qualification_facts.findFirst({
      where: { ...where, id },
    });
    if (!row) this.notFound();
    return row;
  }

  private reader(
    context: UniversityAuthorizationContext,
    organizationId: string,
    family: QualificationFamily,
    programmeId: string,
  ) {
    assertScopeCoversOrganization(context.organizationScope, organizationId);
    const scope = {
      tenant_id: context.tenantId,
      organization_id: organizationId,
    };
    return this.prisma
      .$transaction(async (tx) => {
        await requireProgramme(tx, scope, family, programmeId);
        await requireApprover(
          this.approvers,
          tx,
          scope,
          `${family}.read`,
          context.userId,
        );
        return { ...scope, family, programme_id: programmeId };
      })
      .catch(retryableConflict);
  }

  private notFound(): never {
    throw new NotFoundException({ code: 'QUALIFICATION_VERSION_NOT_FOUND' });
  }
}
