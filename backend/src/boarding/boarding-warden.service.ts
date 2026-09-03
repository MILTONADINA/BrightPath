import { Injectable } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { TENANT_WIDE_BOARDING_SCOPE } from './boarding-organization-scope.helper';
import {
  getWardenStats,
  listWardenAttendance,
  listWardenHouses,
  markWardenAttendance,
} from './boarding-warden-dashboard.helper';

/** Warden dashboard facade; guarded raw SQL lives in the dashboard helper. */
@Injectable()
export class BoardingWardenService {
  constructor(private readonly prisma: PrismaService) {}

  getStats(
    tenantId: string,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return getWardenStats(this.prisma, tenantId, scope);
  }

  listHouses(
    tenantId: string,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return listWardenHouses(this.prisma, tenantId, scope);
  }

  listAttendance(
    tenantId: string,
    limit = 20,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return listWardenAttendance(this.prisma, tenantId, limit, scope);
  }

  markAttendance(
    tenantId: string,
    data: { student_id: string; date: string; status: string },
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return markWardenAttendance(this.prisma, tenantId, data, scope);
  }
}
