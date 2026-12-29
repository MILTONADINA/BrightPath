import { Inject, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AuditService } from '../../audit/audit.service';
import { readSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { isImpersonatedRequest } from '../../common/request-identity';
import { PrismaService } from '../../prisma/prisma.service';
import {
  WORK_LEAVE_GRANTS,
  type WorkLeaveGrantPort,
} from '../../common/capabilities/work-and-leave.capabilities';
import { requireTenantId } from '../../common/require-tenant-id';
import { requireActorId } from '../../common/require-actor-id';
import { WORK_LEAVE_PORTS, type WorkLeavePorts } from './work-leave-ports';
import type { WorkLeaveActor, WorkLeaveDeps } from './work-leave-access.helper';

export type WorkLeaveFullDeps = WorkLeaveDeps & { ports: WorkLeavePorts };

/** Bundles the injected collaborators every work-and-leave helper needs. */
@Injectable()
export class WorkLeaveDepsProvider {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(WORK_LEAVE_GRANTS) private readonly grants: WorkLeaveGrantPort,
    @Inject(WORK_LEAVE_PORTS) private readonly ports: WorkLeavePorts,
  ) {}

  get deps(): WorkLeaveFullDeps {
    return {
      prisma: this.prisma,
      audit: this.audit,
      grants: this.grants,
      ports: this.ports,
    };
  }
}

/** Tenant and actor from the authenticated principal; fail closed otherwise. */
export function actorOf(req: Request): WorkLeaveActor {
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    actorUserId: requireActorId(req.user?.sub),
    ...(readSnapshot(req)?.assurance === 'aal2'
      ? { secondFactorVerified: true }
      : {}),
    ...(isImpersonatedRequest(req) ? { impersonated: true } : {}),
  };
}
