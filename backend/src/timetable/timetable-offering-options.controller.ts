import { Controller, Get, Query, Req } from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { TIMETABLE_CAPABILITY } from '../common/capabilities/timetable.capabilities';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PrismaService } from '../prisma/prisma.service';
import {
  TimetableOfferingOptionsQueryDto,
  TimetableOfferingOptionsView,
} from './dto/timetable-offering-options.dto';
import { RequireTimetableCapability } from './timetable-capability.guard';
import { mappedOfferingChoices } from './timetable-offering-options.helper';
import { TimetableVersionApi } from './timetable-version-api.decorator';
import { timetableVersionSchool } from './timetable-version-scope.helper';

/** Feature 89 FR-022.2: the offering a draft slot may name, picked from a list. */
@TimetableVersionApi()
@Controller('timetables/options/offerings')
export class TimetableOfferingOptionsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RequireTimetableCapability(TIMETABLE_CAPABILITY.DRAFT)
  @ApiOperation({
    summary: 'Offerings mapped to one class section of the drafter school',
  })
  @ProjectedResponse(TimetableOfferingOptionsView)
  async offerings(
    @Query() query: TimetableOfferingOptionsQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requestTenantId(req);
    const school = await timetableVersionSchool(
      this.prisma,
      requestActorId(req),
      tenantId,
      requestRoleScope(req),
    );
    return mappedOfferingChoices(
      this.prisma,
      tenantId,
      school,
      query.class_section_id,
    );
  }
}
