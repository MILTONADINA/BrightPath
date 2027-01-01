import { replayDuty } from './tertiary-replay.helper';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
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
import {
  TertiaryInquiryOfferingView,
  TertiaryInquiryQueryDto,
  TertiaryOfferingView,
  TertiaryPublishOfferingDto,
  TertiaryWithdrawOfferingDto,
} from './dto/tertiary-programme.dto';
import { TertiaryProgrammeService } from './tertiary-programme.service';
import { tertiaryActor } from './tertiary-scope.helper';
import {
  TERTIARY_INQUIRY_THROTTLE,
  TERTIARY_STAFF_THROTTLE,
} from './tertiary-throttle';

/**
 * Programme offerings and the audience-scoped inquiry (FR-005). The inquiry is
 * deliberately NOT the school admission endpoint and creates nothing.
 */
@ApiTags('Tertiary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tertiary')
@UseGuards(SupabaseGuard, StoredSchoolCapabilityGuard)
export class TertiaryProgrammeController {
  constructor(private readonly programmes: TertiaryProgrammeService) {}

  @Get('programmes/published')
  @StoredSchoolCapability('tertiary.programme.inquiry')
  @Throttle(TERTIARY_INQUIRY_THROTTLE)
  @ApiOperation({
    summary:
      'Read published programme offerings for an audience (minimum disclosure; creates nothing)',
  })
  @ApiOkResponse({ type: TertiaryInquiryOfferingView, isArray: true })
  inquire(
    @Req() req: RoleScopedRequest,
    @Query() query: TertiaryInquiryQueryDto,
  ) {
    return this.programmes.inquire(tertiaryActor(req), query);
  }

  @Post('programme-offerings')
  @HttpCode(HttpStatus.CREATED)
  @StoredSchoolCapability('tertiary.programme.publish')
  @replayDuty('tertiary.programme.publish')
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({ summary: 'Publish a programme offering to one audience' })
  @ApiCreatedResponse({ type: TertiaryOfferingView })
  publish(
    @Req() req: RoleScopedRequest,
    @Body() dto: TertiaryPublishOfferingDto,
  ) {
    return this.programmes.publish(tertiaryActor(req), dto);
  }

  @Post('programme-offerings/:id/withdraw')
  @HttpCode(HttpStatus.OK)
  @StoredSchoolCapability('tertiary.programme.publish')
  @replayDuty('tertiary.programme.publish')
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({ summary: 'Withdraw a published programme offering' })
  @ApiOkResponse({ type: TertiaryOfferingView })
  withdraw(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryWithdrawOfferingDto,
  ) {
    return this.programmes.withdraw(tertiaryActor(req), id, dto);
  }
}
