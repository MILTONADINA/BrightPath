import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuditService } from '../../audit/audit.service';
import {
  WORK_LEAVE_GRANTS,
  type WorkLeaveGrantPort,
} from '../../common/capabilities/work-and-leave.capabilities';
import { PrismaService } from '../../prisma/prisma.service';
import {
  findSelfStaff,
  notFound,
  requestDigest,
} from '../work-leave/work-leave-access.helper';
import {
  appealLeaveRequest,
  cancelLeaveRequest,
  createLeaveRequest,
} from '../work-leave/work-leave-leave-request.helper';
import type {
  SchoolLeaveAppealDto,
  SchoolLeaveRequestDto,
} from './dto/school-leave.dto';
import type { WorkLeaveVersionedIntentDto } from '../work-leave/dto/work-leave-leave.dto';
import { checkLeaveDates, myLeave } from './school-leave-request.helper';
import {
  assertLive,
  intentDone,
  recordIntent,
  type Intent,
  type SchoolLeaveActor,
} from './school-leave-live.helper';
import { requestView } from './school-leave-view.helper';

/** J097: a staff member's own leave: read, ask, cancel, appeal. */
@Injectable()
export class SchoolLeaveRequestService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(WORK_LEAVE_GRANTS) private readonly grants: WorkLeaveGrantPort,
  ) {}

  async mine(actor: SchoolLeaveActor) {
    return myLeave(this.prisma, actor, await this.self(actor));
  }

  async request(actor: SchoolLeaveActor, body: SchoolLeaveRequestDto) {
    const staff = await this.self(actor);
    const intent = {
      intentId: body.intent_id,
      act: 'leave.request',
      digest: requestDigest(body),
    };
    if (!(await intentDone(this.prisma, actor, intent))) {
      await checkLeaveDates(this.prisma, actor, body);
      await createLeaveRequest(this.deps(), actor, body, {
        underLock: this.underLock(actor, intent),
      });
    }
    const row = await this.prisma.leave_requests.findFirst({
      where: {
        tenant_id: actor.tenantId,
        staff_id: staff.id,
        intent_id: body.intent_id,
      },
    });
    if (!row) throw notFound();
    return requestView(row);
  }

  async cancel(
    actor: SchoolLeaveActor,
    requestId: string,
    body: WorkLeaveVersionedIntentDto,
  ) {
    const intent = {
      intentId: body.intent_id,
      act: 'leave.cancel',
      digest: requestDigest({ requestId, ...body }),
      subjectId: requestId,
    };
    await this.own(actor, requestId);
    if (!(await intentDone(this.prisma, actor, intent)))
      await cancelLeaveRequest(this.deps(), actor, requestId, body, {
        underLock: this.underLock(actor, intent),
      });
    return requestView(await this.own(actor, requestId));
  }

  async appeal(
    actor: SchoolLeaveActor,
    requestId: string,
    body: SchoolLeaveAppealDto,
  ) {
    const intent = {
      intentId: body.intent_id,
      act: 'leave.appeal',
      digest: requestDigest({ requestId, ...body }),
      subjectId: requestId,
      note: body.grounds,
    };
    await this.own(actor, requestId);
    if (!(await intentDone(this.prisma, actor, intent)))
      await appealLeaveRequest(this.deps(), actor, requestId, body, {
        underLock: this.underLock(actor, intent),
      });
    return requestView(await this.own(actor, requestId));
  }

  private deps() {
    return { prisma: this.prisma, audit: this.audit, grants: this.grants };
  }

  private underLock(actor: SchoolLeaveActor, intent: Intent) {
    return async (tx: Prisma.TransactionClient) => {
      // One writer at a time for one person's leave; the live read follows it.
      const key = `leave-own:${actor.tenantId}:${actor.actorUserId}`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
      await assertLive(tx, actor, 'employment.leave.request');
      await recordIntent(tx, actor, intent);
    };
  }

  /** The caller's staff record at the acting school; no other is theirs. */
  private async self(actor: SchoolLeaveActor) {
    const staff = await findSelfStaff(this.prisma, actor);
    if (staff.organization_id !== actor.actingSchoolId) throw notFound();
    return staff;
  }

  private async own(actor: SchoolLeaveActor, requestId: string) {
    const staff = await this.self(actor);
    const row = await this.prisma.leave_requests.findFirst({
      where: {
        id: requestId,
        tenant_id: actor.tenantId,
        organization_id: actor.actingSchoolId,
        staff_id: staff.id,
      },
    });
    if (!row) throw notFound();
    return row;
  }
}
