import { Injectable } from '@nestjs/common';
import {
  loadPublishedPolicy,
  prerequisiteNotConfigured,
} from '../enrolment-create/enrolment-create-helper';
import { PrismaService } from '../prisma/prisma.service';
import { soleEnrolmentSchool } from './enrolment-prerequisite-school.helper';

/**
 * FR-021: the kinds of the school's published prerequisite policy, read by the
 * loader the authorize and create operations use; with none, their refusal.
 */
@Injectable()
export class EnrolmentPrerequisiteKindReadsService {
  constructor(private readonly prisma: PrismaService) {}

  async published(tenantId: string, actorId: string) {
    const organizationId = await soleEnrolmentSchool(
      this.prisma,
      tenantId,
      actorId,
    );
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
