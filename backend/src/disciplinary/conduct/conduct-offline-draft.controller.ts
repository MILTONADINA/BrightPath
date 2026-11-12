import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles } from '../../auth/roles.decorator';
import { DISCIPLINE_READ_ROLES } from '../disciplinary-access';
import {
  ConductOfflineDraftValidateDto,
  ConductOfflineDraftValidationDto,
} from '../dto/conduct-offline-draft.dto';
import { ConductOfflineDraftService } from './conduct-offline-draft.service';
import { CONDUCT_MUTATION_THROTTLE } from './conduct-throttle';

/**
 * FR-018 (server half): the server contract for typed offline draft intents.
 * It validates only: no draft is stored server-side, nothing is submitted and
 * no purpose partition is read, so no purpose grant applies. The emergency
 * prompt on the device never depends on this route.
 */
@ApiTags('Disciplinary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('disciplinary/conduct')
@UseGuards(SupabaseGuard, RolesGuard)
export class ConductOfflineDraftController {
  constructor(private readonly drafts: ConductOfflineDraftService) {}

  @Post('offline-drafts/validate')
  @HttpCode(HttpStatus.OK)
  @Roles(...DISCIPLINE_READ_ROLES)
  @Throttle(CONDUCT_MUTATION_THROTTLE)
  @ApiOperation({
    summary: 'Validate typed offline conduct draft intents (creates nothing)',
  })
  @ApiOkResponse({ type: ConductOfflineDraftValidationDto })
  @ApiBadRequestResponse({
    description:
      'Unlisted field (status, finding, sanction, tenant) or bad type',
  })
  @ApiResponse({ status: 429, description: 'Conduct throttle' })
  validate(@Body() dto: ConductOfflineDraftValidateDto) {
    return this.drafts.validate(dto);
  }
}
