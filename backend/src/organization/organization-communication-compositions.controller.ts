import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnprocessableEntityResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { authorityActorOf } from '../common/capabilities/institution-model-authority.capabilities';
import { OrganizationCommunicationCompositionsService } from './organization-communication-compositions.service';
import {
  InstitutionModelAudiencePageDto,
  InstitutionModelCompositionCreateDto,
  InstitutionModelCompositionDto,
  InstitutionModelDispatchDto,
  InstitutionModelDispatchSummaryDto,
  InstitutionModelLeafPageQueryDto,
} from './dto/organization-authority.dto';

/**
 * FR-011 communication composition and per-recipient dispatch: two distinct
 * capabilities, both exact-leaf grants plus a current staff assignment, both
 * deny-by-default until OWNER-GRANT-001.
 */
@ApiTags('Organization authority')
@ApiBearerAuth('supabase-jwt')
@Controller('organization/communication-compositions')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class OrganizationCommunicationCompositionsController {
  constructor(
    private readonly compositions: OrganizationCommunicationCompositionsService,
  ) {}

  @Post()
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Same value as intent_id.',
  })
  @ApiOperation({
    summary:
      'Compose exact versioned content for one purpose; the audience is derived server-side',
  })
  @ApiCreatedResponse({ type: InstitutionModelCompositionDto })
  @ApiBadRequestResponse({
    description: 'COMMUNICATION.RECIPIENTS.NOT_ACCEPTED or validation failure',
  })
  @ApiForbiddenResponse({
    description: 'No exact-leaf compose grant or no current assignment',
  })
  @ApiConflictResponse({ description: 'Intent reused for different content' })
  @ApiUnprocessableEntityResponse({
    description: 'COMMUNICATION.AUDIENCE.TOO_LARGE',
  })
  compose(
    @Req() req: AuthenticatedRequest,
    @Body() dto: InstitutionModelCompositionCreateDto,
  ) {
    return this.compositions.compose(authorityActorOf(req), dto);
  }

  @Get(':id/audience')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({
    summary:
      'Inspect the server-derived audience snapshot (keyset, limit <= 100)',
  })
  @ApiOkResponse({ type: InstitutionModelAudiencePageDto })
  @ApiForbiddenResponse({
    description: 'No exact-leaf compose grant or no current assignment',
  })
  @ApiNotFoundResponse({ description: 'Composition not found in that leaf' })
  audience(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: InstitutionModelLeafPageQueryDto,
  ) {
    return this.compositions.audience(authorityActorOf(req), id, query);
  }

  @Post(':id/dispatches')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Same value as intent_id.',
  })
  @ApiOperation({
    summary:
      'Dispatch pending recipients through the sandbox adapter after rechecking dispatcher, author, content and each consent',
  })
  @ApiCreatedResponse({ type: InstitutionModelDispatchSummaryDto })
  @ApiForbiddenResponse({
    description: 'Dispatcher or author authority is not current',
  })
  @ApiNotFoundResponse({ description: 'Composition not found in that leaf' })
  @ApiConflictResponse({
    description: 'COMMUNICATION.COMPOSITION.CONTENT_ALTERED',
  })
  dispatch(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: InstitutionModelDispatchDto,
  ) {
    return this.compositions.dispatch(authorityActorOf(req), id, dto);
  }
}
