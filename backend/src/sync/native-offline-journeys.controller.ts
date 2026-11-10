import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiExtraModels,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SYNC_WRITE_ROLES } from '../auth/app-roles';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  requestActorId,
  requestTenantId,
} from '../common/request-identity';
import {
  NativeOfflineJourneysErrorEnvelopeDto,
  NativeOfflineJourneysIntentScopeQueryDto,
  NativeOfflineJourneysIntentStatusDto,
  NativeOfflineJourneysRegisterIntentDto,
  NativeOfflineJourneysRegistryPageDto,
  NativeOfflineJourneysRegistryQueryDto,
} from './dto/native-offline-journeys.dto';
import {
  NativeOfflineJourneysHelper,
  type NativeOfflineScope,
  registryPage,
} from './native-offline-journeys.helper';

/**
 * Feature 25 native offline journeys. Disabled in FIRST_SCHOOL_PORTAL_V1
 * (ReleaseAdmissionGuard containment; no catalogue operation admitted).
 */
@ApiTags('Sync')
@ApiBearerAuth('supabase-jwt')
@ApiExtraModels(NativeOfflineJourneysErrorEnvelopeDto)
@ApiUnauthorizedResponse({ type: NativeOfflineJourneysErrorEnvelopeDto })
@Controller('sync/native-offline')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...SYNC_WRITE_ROLES)
export class NativeOfflineJourneysController {
  constructor(private readonly helper: NativeOfflineJourneysHelper) {}

  @Get('error-registry')
  @ApiOperation({ summary: 'Read the generated error registry (paged)' })
  @ApiOkResponse({ type: NativeOfflineJourneysRegistryPageDto })
  registry(
    @Query() query: NativeOfflineJourneysRegistryQueryDto,
  ): NativeOfflineJourneysRegistryPageDto {
    return registryPage(query.cursor, query.limit);
  }

  @Post('intents')
  @HttpCode(200)
  @ApiOperation({
    summary:
      'Register a durable offline intent; replay returns the existing receipt',
  })
  @ApiOkResponse({ type: NativeOfflineJourneysIntentStatusDto })
  @ApiNotFoundResponse({ type: NativeOfflineJourneysErrorEnvelopeDto })
  @ApiConflictResponse({ type: NativeOfflineJourneysErrorEnvelopeDto })
  register(
    @Req() req: AuthenticatedRequest,
    @Body() dto: NativeOfflineJourneysRegisterIntentDto,
  ): Promise<NativeOfflineJourneysIntentStatusDto> {
    return this.helper.registerIntent(
      scopeOf(req, dto.organization_id),
      dto,
    );
  }

  @Get('intents/:intentId')
  @ApiOperation({ summary: 'Authenticated status read by intent_id' })
  @ApiOkResponse({ type: NativeOfflineJourneysIntentStatusDto })
  @ApiNotFoundResponse({ type: NativeOfflineJourneysErrorEnvelopeDto })
  status(
    @Req() req: AuthenticatedRequest,
    @Param('intentId', new ParseUUIDPipe({ version: '4' })) intentId: string,
    @Query() query: NativeOfflineJourneysIntentScopeQueryDto,
  ): Promise<NativeOfflineJourneysIntentStatusDto> {
    return this.helper.readStatus(
      scopeOf(req, query.organization_id),
      intentId,
    );
  }
}

function scopeOf(
  req: AuthenticatedRequest,
  organizationId: string,
): NativeOfflineScope {
  return {
    tenantId: requestTenantId(req),
    organizationId,
    userId: requestActorId(req),
  };
}
