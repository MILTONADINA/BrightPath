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
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { getStaffRoles } from '../auth/app-roles';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  UxJourneysCreateSupportHandoffDto,
  UxJourneysReconcileSupportHandoffDto,
  UxJourneysSupportHandoffDto,
  UxJourneysSupportHandoffListQueryDto,
  UxJourneysSupportHandoffPageDto,
} from './dto/ux-journeys-support-handoff.dto';
import { SupportHandoffsService } from './support-handoffs.service';
import { uxJourneysActorOf } from './ux-journeys-actor.helper';

/**
 * Manual support handoffs (feature 41 FR-013). The staff-role list is only the
 * coarse presentation gate; authority is the deny-by-default capability grant
 * checked in the service. A handoff never posts money, creates an approval or
 * writes custody.
 */
@ApiTags('Support')
@ApiBearerAuth('supabase-jwt')
@Controller('support/handoffs')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...getStaffRoles())
export class SupportHandoffsController {
  constructor(private readonly handoffs: SupportHandoffsService) {}

  @Post()
  @Throttle({ long: { limit: 10, ttl: 60_000 } })
  @ApiOperation({ summary: 'Create a durable manual-support handoff' })
  @ApiHeader({ name: 'Idempotency-Key', required: false })
  @ApiCreatedResponse({ type: UxJourneysSupportHandoffDto })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 403, description: 'Not a verified support actor' })
  @ApiResponse({ status: 404, description: 'Not found (non-disclosing)' })
  @ApiResponse({
    status: 409,
    description: 'intent_id reused with a different request',
  })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  create(
    @Body() dto: UxJourneysCreateSupportHandoffDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<UxJourneysSupportHandoffDto> {
    return this.handoffs.create(uxJourneysActorOf(req), dto);
  }

  @Get()
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Keyset-paged handoffs in the caller scope (<= 100)',
  })
  @ApiOkResponse({ type: UxJourneysSupportHandoffPageDto })
  @ApiResponse({ status: 403, description: 'Not a verified support actor' })
  @ApiResponse({ status: 404, description: 'Not found (non-disclosing)' })
  list(
    @Query() query: UxJourneysSupportHandoffListQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<UxJourneysSupportHandoffPageDto> {
    return this.handoffs.list(uxJourneysActorOf(req), query);
  }

  @Post(':id/reconcile')
  @Throttle({ long: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Record, exactly once, that the manual work was reconciled',
  })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiHeader({ name: 'Idempotency-Key', required: false })
  @ApiOkResponse({ type: UxJourneysSupportHandoffDto })
  @ApiResponse({ status: 403, description: 'Not a verified support actor' })
  @ApiResponse({ status: 404, description: 'Not found (non-disclosing)' })
  @ApiResponse({
    status: 409,
    description: 'Already reconciled or version changed',
  })
  reconcile(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UxJourneysReconcileSupportHandoffDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<UxJourneysSupportHandoffDto> {
    return this.handoffs.reconcile(uxJourneysActorOf(req), id, dto);
  }
}
