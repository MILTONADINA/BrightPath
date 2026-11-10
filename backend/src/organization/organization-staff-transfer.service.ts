import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  transferStaffSchool,
  type StaffSchoolTransferInput,
  type StaffSchoolTransferResult,
} from './organization-staff-transfer.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/** feature-36 FR-017 (BP-STAFF-SCHOOL-TRANSFER-001): sibling staff transfer write. */
@Injectable()
export class OrganizationStaffTransferService {
  constructor(private readonly prisma: PrismaService) {}

  async transferStaff(
    tenantId: string,
    input: Omit<StaffSchoolTransferInput, 'tenantId' | 'actorScope'>,
    actorScope: ActorOrganizationScope | undefined,
  ): Promise<StaffSchoolTransferResult | null> {
    if (!actorScope) {
      throw new ForbiddenException('School authorization scope is required');
    }
    return transferStaffSchool(this.prisma, {
      ...input,
      tenantId,
      actorScope,
    });
  }
}
