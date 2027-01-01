import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  StoredSchoolCapability,
  StoredSchoolCapabilityGuard,
} from '../auth/role-grants/stored-school-capability.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import {
  ProgrammePage,
  programmePage,
} from './programme-enrolment-page.helper';
import { TertiaryPageQueryDto } from './dto/tertiary-base.dto';
import { tertiaryActor } from './tertiary-scope.helper';
import { TERTIARY_STAFF_THROTTLE } from './tertiary-throttle';

@ApiTags('Tertiary')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary')
@UseGuards(SupabaseGuard, StoredSchoolCapabilityGuard)
export class ProgrammeEnrolmentReadController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('enrolments/offers')
  @StoredSchoolCapability('tertiary.enrolment.create')
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({ summary: 'Accepted offers awaiting enrolment' })
  @ApiOkResponse({ type: ProgrammePage })
  offers(@Req() req: RoleScopedRequest, @Query() query: TertiaryPageQueryDto) {
    return programmePage(this.prisma, tertiaryActor(req), query, false);
  }

  @Get('enrolments')
  @StoredSchoolCapability('tertiary.enrolment.create')
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({ summary: 'Committed programme enrolments' })
  @ApiOkResponse({ type: ProgrammePage })
  list(@Req() req: RoleScopedRequest, @Query() query: TertiaryPageQueryDto) {
    return programmePage(this.prisma, tertiaryActor(req), query, true);
  }
}
