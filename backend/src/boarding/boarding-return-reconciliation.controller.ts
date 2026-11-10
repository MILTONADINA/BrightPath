import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
  ParseIntPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiConflictResponse,
} from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import {
  BOARDING_WELFARE_MANAGE_ROLES,
  BOARDING_WELFARE_READ_ROLES,
} from './boarding-welfare.access';
import { ExeatReasonDto } from './dto/boarding.dto';
import {
  type BoardingRequest,
  boardingRequestScope,
} from './boarding-request-scope.helper';
import {
  listOpenReturnDiscrepancies,
  RETURN_DISCREPANCY_MAX_PAGE,
  resolveReturnDiscrepancy,
} from './boarding-return-discrepancy.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/** Return discrepancies kept for human reconciliation (BP-BOARDING-RETURN-001). */
@ApiTags('Boarding')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('boarding')
@UseGuards(SupabaseGuard, RolesGuard)
export class BoardingReturnReconciliationController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('return-discrepancies')
  @Roles(...BOARDING_WELFARE_READ_ROLES)
  @ApiOperation({
    summary:
      'List open return discrepancies (ids, kind and times only; no welfare or contact detail)',
  })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiResponse({ status: 200, description: 'Open return discrepancies' })
  listDiscrepancies(
    @Req() req: BoardingRequest,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return listOpenReturnDiscrepancies(
      this.prisma,
      tenantId,
      limit ?? RETURN_DISCREPANCY_MAX_PAGE,
      boardingRequestScope(req),
    );
  }

  @Post('return-discrepancies/:id/resolve')
  @Roles(...BOARDING_WELFARE_MANAGE_ROLES)
  @ApiOperation({
    summary:
      'Resolve a return discrepancy with a note; the leave and its welfare workflows are not closed',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Discrepancy resolved' })
  @ApiConflictResponse({ description: 'ALREADY_RESOLVED' })
  resolveDiscrepancy(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: ExeatReasonDto,
    @Req() req: BoardingRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return resolveReturnDiscrepancy(
      this.prisma,
      id,
      tenantId,
      actorId,
      data.reason,
      boardingRequestScope(req),
    );
  }
}
