import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { rolesForTertiaryCapability } from '../common/capabilities/tertiary-admission-progression.capabilities';
import { tertiaryActor } from './tertiary-scope.helper';
import { TERTIARY_STAFF_THROTTLE } from './tertiary-throttle';
import {
  TertiaryClassifyAwardDto,
  TertiaryRecordAwardDto,
} from './dto/tertiary-progression.dto';
import { TertiaryAwardClassificationService } from './tertiary-award-classification.service';
import { TertiaryAwardService } from './tertiary-award.service';
import {
  TertiaryAwardClassificationView,
  TertiaryAwardView,
} from './dto/tertiary-progression-response.dto';

/** Award classification under the effective award policy and the immutable award transition. */
@ApiTags('Tertiary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tertiary')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryAwardController {
  constructor(
    private readonly awards: TertiaryAwardService,
    private readonly classifications: TertiaryAwardClassificationService,
  ) {}

  @Post('award-classifications')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...rolesForTertiaryCapability('tertiary.award.classify'))
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary:
      'Classify under the exact award policy; mixed versions are rejected',
  })
  @ApiCreatedResponse({
    type: TertiaryAwardClassificationView,
    description: 'Classification recorded (or replayed)',
  })
  classify(
    @Req() req: RoleScopedRequest,
    @Body() dto: TertiaryClassifyAwardDto,
  ) {
    return this.classifications.classify(tertiaryActor(req), dto);
  }

  @Post('awards')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...rolesForTertiaryCapability('tertiary.award.record'))
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary: 'Record an immutable award (a correction supersedes by link)',
  })
  @ApiCreatedResponse({
    type: TertiaryAwardView,
    description: 'Award recorded (or replayed)',
  })
  award(@Req() req: RoleScopedRequest, @Body() dto: TertiaryRecordAwardDto) {
    return this.awards.record(tertiaryActor(req), dto);
  }
}
