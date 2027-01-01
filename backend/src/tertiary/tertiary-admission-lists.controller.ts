import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  StoredSchoolCapability,
  StoredSchoolCapabilityGuard,
} from '../auth/role-grants/stored-school-capability.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import * as Dto from './dto/tertiary-admission-lists.dto';
import { TertiaryAdmissionCaseItemView } from './dto/tertiary-admission-read.dto';
import {
  TertiaryPageQueryDto,
  TertiarySchoolDto,
} from './dto/tertiary-base.dto';
import { QUEUE_DUTIES } from './tertiary-admission-read.helper';
import { TertiaryAdmissionListsService } from './tertiary-admission-lists.service';
import { tertiaryActor } from './tertiary-scope.helper';
import { TERTIARY_STAFF_THROTTLE } from './tertiary-throttle';

@ApiTags('Tertiary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Throttle(TERTIARY_STAFF_THROTTLE)
@Controller('tertiary')
@UseGuards(SupabaseGuard, StoredSchoolCapabilityGuard)
export class TertiaryAdmissionListsController {
  constructor(private readonly lists: TertiaryAdmissionListsService) {}

  @Get('programme-offerings')
  @StoredSchoolCapability(
    'tertiary.application.submit',
    'tertiary.programme.publish',
  )
  @ApiOperation({ summary: 'Published programme offerings of the school' })
  @ApiOkResponse({ type: Dto.TertiaryListedOfferingPage })
  offerings(
    @Req() req: RoleScopedRequest,
    @Query() query: TertiaryPageQueryDto,
  ) {
    return this.lists.offerings(tertiaryActor(req), query);
  }

  @Get('admission-programmes')
  @StoredSchoolCapability('tertiary.programme.publish')
  @ApiOperation({ summary: 'Active academic programmes of the school' })
  @ApiOkResponse({ type: Dto.TertiaryListedProgrammePage })
  programmes(
    @Req() req: RoleScopedRequest,
    @Query() query: TertiaryPageQueryDto,
  ) {
    return this.lists.programmes(tertiaryActor(req), query);
  }

  @Get('applicants')
  @StoredSchoolCapability('tertiary.application.submit')
  @ApiOperation({ summary: 'People of the school an application can name' })
  @ApiOkResponse({ type: Dto.TertiaryListedApplicantPage })
  applicants(
    @Req() req: RoleScopedRequest,
    @Query() query: TertiaryPageQueryDto,
  ) {
    return this.lists.applicants(tertiaryActor(req), query);
  }

  @Get('admissions/cases/:id')
  @StoredSchoolCapability(...QUEUE_DUTIES)
  @ApiOperation({ summary: 'One admission case of the school' })
  @ApiOkResponse({ type: TertiaryAdmissionCaseItemView })
  oneCase(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: TertiarySchoolDto,
  ) {
    return this.lists.oneCase(tertiaryActor(req), id, query.organization_id);
  }
}
