import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  ApproveTvetAccommodationRequestDto,
  CreateTvetAccommodationRequestDto,
  TvetAccommodationPageQueryDto,
} from '../dto/tvet-accommodation-request.dto';
import { approveTvetAccommodationRequest } from './tvet-accommodation-approval.helper';
import {
  accommodationPage,
  accommodationPageArgs,
} from './tvet-accommodation-page.helper';
import {
  ACCOMMODATION_REQUEST_SELECT,
  describeAccommodationRequests,
} from './tvet-accommodation-request-reads.helper';
import { enterTvetAccommodationRequest } from './tvet-accommodation-entry.helper';
import type { TvetCompetencySchool } from './tvet-competency-scope';

export type TvetAccommodationCaller = TvetCompetencySchool & {
  userId: string;
};

/** Feature 91 FR-023: requests entered by one person, approved by another. */
@Injectable()
export class TvetAccommodationRequestsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    caller: TvetAccommodationCaller,
    query: TvetAccommodationPageQueryDto,
  ) {
    const { limit, after, orderBy, take } = accommodationPageArgs(query);
    const rows = await this.prisma.competency_accommodation_requests.findMany({
      where: {
        tenant_id: caller.tenantId,
        organization_id: caller.organizationId,
        ...after,
      },
      select: ACCOMMODATION_REQUEST_SELECT,
      orderBy,
      take,
    });
    const view = await describeAccommodationRequests(
      this.prisma,
      caller,
      caller.userId,
      rows,
    );
    return accommodationPage(rows, limit, view);
  }

  /** The one read that returns the reason. */
  async read(caller: TvetAccommodationCaller, id: string) {
    const row = await this.prisma.competency_accommodation_requests.findFirst({
      where: {
        id,
        tenant_id: caller.tenantId,
        organization_id: caller.organizationId,
      },
      select: { ...ACCOMMODATION_REQUEST_SELECT, reason: true },
    });
    if (!row) throw new NotFoundException('Not found');
    const view = await describeAccommodationRequests(
      this.prisma,
      caller,
      caller.userId,
      [row],
    );
    return { ...view(row), reason: row.reason };
  }

  enter(
    caller: TvetAccommodationCaller,
    dto: CreateTvetAccommodationRequestDto,
  ) {
    return enterTvetAccommodationRequest(this.prisma, caller, dto);
  }

  approve(
    caller: TvetAccommodationCaller,
    requestId: string,
    dto: ApproveTvetAccommodationRequestDto,
  ) {
    return approveTvetAccommodationRequest(this.prisma, caller, requestId, dto);
  }
}
