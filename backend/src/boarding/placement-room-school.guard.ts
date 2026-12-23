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
import type { BoardingRequest } from './boarding-request-scope.helper';

/**
 * BP-BOARDING-PLACE-001: the school of a placement is the school of its room,
 * read from the stored row under the caller's tenant and never from the
 * request. Live staff of that school are admitted to it; everyone else gets the
 * answer of a missing room. The service still requires BOARDING_PLACE.
 */
@Injectable()
export class PlacementRoomSchoolGuard implements CanActivate {
  private readonly logger = new Logger(PlacementRoomSchoolGuard.name);

  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<BoardingRequest & { body?: { room_id?: unknown } }>();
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
      select: { dormitories: { select: { organization_id: true } } },
    });
    const organizationId = room?.dormitories?.organization_id;
    if (!organizationId) this.refuse('room_unknown');
    const staff = await isStaffMemberOfSchool(
      tenantId,
      organizationId,
      userId,
      new Date(),
      this.prisma,
    );
    if (!staff) this.refuse('not_staff');
    request.organizationScope = {
      tenantWide: false,
      organizationIds: [organizationId],
    };
    return true;
  }

  private refuse(reason: string): never {
    this.logger.warn(`placement denied: ${reason}`);
    throw new NotFoundException('Room not found');
  }
}
