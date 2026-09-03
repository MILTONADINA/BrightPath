import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  boardingRecordOrganizationWhere,
  TENANT_WIDE_BOARDING_SCOPE,
} from './boarding-organization-scope.helper';

/**
 * BoardingHostelsService — read access to university_hostels for the tertiary
 * boarding views. tenant_id is always supplied by the controller from the JWT.
 */
@Injectable()
export class BoardingHostelsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(
    tenantId: string,
    filters?: { type?: string; status?: string },
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    const where: Prisma.university_hostelsWhereInput = {
      tenant_id: tenantId,
      ...boardingRecordOrganizationWhere(scope),
    };
    if (filters?.type) where.hostel_type = filters.type;
    if (filters?.status === 'active') where.is_active = true;
    else if (filters?.status === 'inactive') where.is_active = false;

    return this.prisma.university_hostels.findMany({
      where,
      orderBy: { hostel_name: 'asc' },
      take: 200,
    });
  }
}
