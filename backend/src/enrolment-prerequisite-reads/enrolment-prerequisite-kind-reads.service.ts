import { Injectable } from '@nestjs/common';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import {
  loadPublishedPolicy,
  prerequisiteNotConfigured,
} from '../enrolment-create/enrolment-create-helper';
import { enrolmentGrantScope } from '../enrolment-create/enrolment-grant-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * FR-021: the kinds of the school's published prerequisite policy, read by the
 * loader the authorize and create operations use; with none, their refusal.
 */
@Injectable()
export class EnrolmentPrerequisiteKindReadsService {
  constructor(private readonly prisma: PrismaService) {}

  async published(tenantId: string, actorId: string, organizationId: string) {
    const scope = await enrolmentGrantScope(this.prisma, tenantId, actorId);
    assertScopeCoversOrganization(scope, organizationId, 'the policy school');
    const policy = await loadPublishedPolicy(
      this.prisma,
      tenantId,
      organizationId,
    );
    if (!policy) throw prerequisiteNotConfigured();
    return {
      organization_id: organizationId,
      policy_version_id: policy.id,
      prerequisite_kinds: policy.prerequisiteKinds,
    };
  }
}
