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
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { Roles } from '../../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  RECORD_BOUNDARY_OPERATIONS as OPS,
  recordBoundaryRoles,
} from '../../common/capabilities/record-boundaries.capabilities';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../../common/request-identity';
import { RecordBoundaryWriteoffService } from './finance-writeoff.service';
import {
  RecordBoundaryWriteoffApproveDto,
  RecordBoundaryWriteoffListQueryDto,
  RecordBoundaryWriteoffPageDto,
  RecordBoundaryWriteoffPrepareDto,
  RecordBoundaryWriteoffResponseDto,
} from './dto/finance-writeoff.dto';

const READ_ROLES = [
  ...recordBoundaryRoles(OPS.WRITEOFF_PREPARE),
  ...recordBoundaryRoles(OPS.WRITEOFF_APPROVE),
];

/** Debt write-offs with preparer/approver separation (FR-019). Grants are empty: every route answers 403. */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'FINANCE.WRITEOFF.NOT_APPROVED, FINANCE.WRITEOFF.SEPARATION_REQUIRED or no grant',
})
@ApiNotFoundResponse({
  description: 'RECORD_BOUNDARY.RECORD.NOT_FOUND (non-disclosing)',
})
@Controller('finance/writeoffs')
@UseGuards(SupabaseGuard, RolesGuard)
export class RecordBoundaryWriteoffController {
  constructor(private readonly writeoffs: RecordBoundaryWriteoffService) {}

  @Post()
  @Roles(...recordBoundaryRoles(OPS.WRITEOFF_PREPARE))
  @Throttle({ long: { ttl: 60_000, limit: 30 } })
  @ApiOperation({
    summary:
      'Prepare one exact write-off of an outstanding obligation (idempotent by intent_id)',
  })
  @ApiCreatedResponse({ type: RecordBoundaryWriteoffResponseDto })
  @ApiConflictResponse({
    description:
      'FINANCE.WRITEOFF.EXCEEDS_HEADROOM, FINANCE.WRITEOFF.CONCURRENT_PAYMENT or FINANCE.WRITEOFF.STATE_CONFLICT',
  })
  @ApiUnprocessableEntityResponse({
    description: 'FINANCE.WRITEOFF.CURRENCY_MISMATCH',
  })
  prepare(
    @Req() req: RoleScopedRequest,
    @Body() dto: RecordBoundaryWriteoffPrepareDto,
  ) {
    return this.writeoffs.prepare(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      dto,
    );
  }

  @Post(':id/approve')
  @Roles(...recordBoundaryRoles(OPS.WRITEOFF_APPROVE))
  @Throttle({ long: { ttl: 60_000, limit: 30 } })
  @ApiOperation({
    summary:
      'Approve a prepared write-off; the approver must differ from the preparer',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiCreatedResponse({ type: RecordBoundaryWriteoffResponseDto })
  @ApiConflictResponse({
    description:
      'FINANCE.WRITEOFF.EXCEEDS_HEADROOM, FINANCE.WRITEOFF.CONCURRENT_PAYMENT or FINANCE.WRITEOFF.STATE_CONFLICT',
  })
  approve(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordBoundaryWriteoffApproveDto,
  ) {
    return this.writeoffs.approve(
      requestActorId(req),
      requestTenantId(req),
      requestRoleScope(req),
      id,
      dto,
    );
  }

  @Get()
  @Roles(...READ_ROLES)
  @Throttle({ long: { ttl: 60_000, limit: 120 } })
  @ApiOperation({
    summary: "One obligation's write-offs, newest first (at most 100 per page)",
  })
  @ApiOkResponse({ type: RecordBoundaryWriteoffPageDto })
  list(
    @Req() req: RoleScopedRequest,
    @Query() query: RecordBoundaryWriteoffListQueryDto,
  ) {
    return this.writeoffs.list(
      requestTenantId(req),
      requestRoleScope(req),
      query,
    );
  }

  @Get(':id')
  @Roles(...READ_ROLES)
  @Throttle({ long: { ttl: 60_000, limit: 120 } })
  @ApiOperation({ summary: 'One write-off and its approval state' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: RecordBoundaryWriteoffResponseDto })
  get(@Req() req: RoleScopedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.writeoffs.get(requestTenantId(req), requestRoleScope(req), id);
  }
}
