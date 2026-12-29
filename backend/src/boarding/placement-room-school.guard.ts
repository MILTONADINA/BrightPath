import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { isStaffMemberOfSchool } from '../auth/role-grants/school-capability-holding.helper';
import { isImpersonatedRequest } from '../common/request-identity';
import { PrismaService } from '../prisma/prisma.service';
import { liveBoardingAssignmentWhere } from './assignment-lifecycle.helper';
import {
  hasPlacementCapability,
  placementCapabilityRequired,
} from './boarding-placement-capability.helper';
import type { BoardingRequest } from './boarding-request-scope.helper';

type PlacementRequest = BoardingRequest & {
  body?: { room_id?: unknown };
  params?: { id?: string };
};

/**
 * BP-BOARDING-PLACE-001: the school of a placement is the school of its room,
 * read from the stored row under the caller's tenant and never from the
 * request. Everyone but live staff of that school gets the answer of a missing
 * room. BOARDING_PLACE is asked here, before any learner or placement is read,
 * so a refusal tells nothing about either; the service asks it again under lock
 * and that check is the authoritative one.
 */
@Injectable()
export class PlacementRoomSchoolGuard implements CanActivate {
  private readonly logger = new Logger(PlacementRoomSchoolGuard.name);

  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<PlacementRequest>();
    const endId = request.params?.id;
    if (endId !== undefined) return this.admitEnd(request, endId);
    if (isImpersonatedRequest(request)) this.refuse('support_session');
    const roomId = request.body?.room_id;
    // Guards run before validation: a value that is no id is left to the DTO
    // pipe, and no school scope is set for it.
    if (typeof roomId !== 'string' || !isUUID(roomId)) return true;
    const tenantId = request.user?.tenant_id;
    const userId = request.user?.sub ?? request.user?.userId;
    if (!tenantId || !userId) this.refuse('no_principal');
    const room = await this.prisma.dormitory_rooms.findFirst({
      where: {
        id: roomId,
        tenant_id: tenantId,
        dormitories: { tenant_id: tenantId },
      },
      select: {
        dormitory_id: true,
        dormitories: { select: { organization_id: true } },
      },
    });
    const organizationId = room?.dormitories?.organization_id;
    if (!room || !organizationId) this.refuse('room_unknown');
    return this.admit(
      request,
      { tenantId, userId, dormitoryId: room.dormitory_id, organizationId },
      'Room not found',
    );
  }

  /**
   * The end of a placement takes the same rule, from the placement's room. A
   * caller who holds BOARDING_PLACE nowhere is refused before the placement is
   * read, so the answer does not say whether it exists.
   */
  private async admitEnd(
    request: PlacementRequest,
    id: string,
  ): Promise<boolean> {
    const missing = 'Allocation not found';
    if (isImpersonatedRequest(request)) this.refuse('support_session', missing);
    const tenantId = request.user?.tenant_id;
    const userId = request.user?.sub ?? request.user?.userId;
    if (!tenantId || !userId) this.refuse('no_principal', missing);
    const onDuty = await this.prisma.boarding_placement_assignments.findFirst({
      where: {
        tenant_id: tenantId,
        staff_user_id: userId,
        capability: 'BOARDING_PLACE',
        ...liveBoardingAssignmentWhere(),
      },
      select: { id: true },
    });
    if (!onDuty) this.refuseCapability();
    // A value that is no id is left to the ParseUUIDPipe.
    if (!isUUID(id)) return true;
    const placement = await this.prisma.bed_allocations.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        dormitories: { tenant_id: tenantId },
      },
      select: {
        dormitory_id: true,
        dormitories: { select: { organization_id: true } },
      },
    });
    const organizationId = placement?.dormitories?.organization_id;
    if (!placement || !organizationId) {
      this.refuse('placement_unknown', missing);
    }
    const dormitoryId = placement.dormitory_id;
    return this.admit(
      request,
      { tenantId, userId, dormitoryId, organizationId },
      missing,
    );
  }

  /** Staff of that school, then BOARDING_PLACE for that dormitory. */
  private async admit(
    request: PlacementRequest,
    at: {
      tenantId: string;
      userId: string;
      dormitoryId: string;
      organizationId: string;
    },
    missing: string,
  ): Promise<boolean> {
    const { tenantId, userId, dormitoryId, organizationId } = at;
    const staff = await isStaffMemberOfSchool(
      tenantId,
      organizationId,
      userId,
      new Date(),
      this.prisma,
    );
    if (!staff) this.refuse('not_staff', missing);
    const scope = { tenantWide: false, organizationIds: [organizationId] };
    const capable = await hasPlacementCapability(
      this.prisma,
      tenantId,
      userId,
      dormitoryId,
      organizationId,
      scope,
    );
    if (!capable) this.refuseCapability();
    request.organizationScope = scope;
    return true;
  }

  private refuseCapability(): never {
    this.logger.warn('placement denied: capability');
    throw placementCapabilityRequired();
  }

  private refuse(reason: string, missing = 'Room not found'): never {
    this.logger.warn(`placement denied: ${reason}`);
    throw new NotFoundException(missing);
  }
}
