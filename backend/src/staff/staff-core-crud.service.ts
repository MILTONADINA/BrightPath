import { Injectable, Inject } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { PrismaService } from '../prisma/prisma.service';
import {
  type StaffRecordUpdateArgs,
  updateStaffRecord,
} from './staff-update.helper';
import * as directory from './staff-directory-select';
import {
  exitRequestRequired,
  scheduleStaffExit,
  type StaffExitRequest,
} from './staff-offboarding.helper';
import { EmploymentRelationshipsExitService } from './employment-relationships-exit.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { NO_STAFF_ORGANIZATION_SCOPE } from './staff-organization-scope.helper';
import { getStaffStats } from './staff-stats.helper';

/** findAll/findOne/update/remove/getStats split from StaffCoreService. */
@Injectable()
export class StaffCoreCrudService {
  constructor(
    private prisma: PrismaService,
    @Inject('SUPABASE_CLIENT') private supabase: SupabaseClient,
    private exitService: EmploymentRelationshipsExitService,
  ) {}

  async getStats(
    tenantId: string,
    organizationId?: string,
    organizationScope: ActorOrganizationScope = NO_STAFF_ORGANIZATION_SCOPE,
  ) {
    return getStaffStats(
      this.prisma,
      tenantId,
      organizationId,
      organizationScope,
    );
  }

  // FR-014/FR-017: the crud read and write paths delegate to the minimized
  // directory projection and the audited update so no whole-row include or
  // unaudited write is reachable through this service.
  findAll(params: directory.StaffDirectoryQuery) {
    return directory.findStaffDirectoryPage(this.prisma, params);
  }

  findOne(...args: directory.StaffDirectoryRecordArgs) {
    return directory.findStaffDirectoryRecord(this.prisma, ...args);
  }

  update(...args: StaffRecordUpdateArgs) {
    return updateStaffRecord(this.prisma, ...args);
  }

  /**
   * US-17.2 / FR-013: DELETE /staff/:id schedules the cancellable exit
   * transition; grants/sessions are fenced only at its effective instant and
   * every history row is retained. Without an exit request it is denied.
   */
  async remove(
    id: string,
    tenantId: string,
    actorUserId: string,
    request?: StaffExitRequest,
    organizationScope: ActorOrganizationScope = NO_STAFF_ORGANIZATION_SCOPE,
  ) {
    if (!request) throw exitRequestRequired();
    return scheduleStaffExit(
      {
        prisma: this.prisma,
        supabase: this.supabase,
        exitService: this.exitService,
      },
      { tenantId, actorUserId, staffId: id, scope: organizationScope, request },
    );
  }
}
