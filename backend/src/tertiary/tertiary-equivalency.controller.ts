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
import { TertiaryEquivalencyDecisionDto } from './dto/tertiary-admission.dto';
import { TertiaryEquivalencyService } from './tertiary-equivalency.service';
import { tertiaryActor } from './tertiary-scope.helper';
import { TERTIARY_STAFF_THROTTLE } from './tertiary-throttle';
import { TertiaryEquivalencyDecisionView } from './dto/tertiary-admission-response.dto';

/** Credential equivalency decisions (FR-004); corrections append, never edit. */
@ApiTags('Tertiary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tertiary')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryEquivalencyController {
  constructor(private readonly equivalency: TertiaryEquivalencyService) {}

  @Post('equivalency-decisions')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...rolesForTertiaryCapability('tertiary.equivalency.evaluate'))
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary:
      'Record or correct a credential equivalency decision (append-only)',
  })
  @ApiCreatedResponse({
    type: TertiaryEquivalencyDecisionView,
    description: 'Equivalency decision appended (or replayed)',
  })
  evaluate(
    @Req() req: RoleScopedRequest,
    @Body() dto: TertiaryEquivalencyDecisionDto,
  ) {
    return this.equivalency.decide(tertiaryActor(req), dto);
  }
}
