import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  IctAdminCapabilityGuard,
  type IctAdminScopedRequest,
  RequireIctAdminCapability,
  requireIctAdminScope,
} from './ict-admin-capability.guard';
import { requireIctIdempotencyKey } from './ict-intent.helper';
import {
  IctReleaseAuthorityGuard,
  IctReleaseOperation,
} from './ict-release-authority.guard';
import {
  IctServiceCreateDto,
  IctServiceListQueryDto,
  IctServicePageDto,
  IctServiceRecordResponseDto,
  IctServiceUpdateDto,
} from './ict-services.dto';
import { IctServicesService } from './ict-services.service';

/**
 * Feature 20 US-20.4 / FR-013 routes, relative to /api/v1. Dependency metadata
 * only: no route here reads or writes a credential or activates a provider.
 * Authority is the exact `ict.service.*` capability at an explicit leaf
 * (never a role label); every route carries the release-authority marker.
 */
@ApiTags('IT Support - Services')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'No session' })
@ApiForbiddenResponse({
  description: 'ICT service capability missing (no resource detail)',
})
@ApiNotFoundResponse({
  description:
    'Unknown or out-of-scope record, or operation not admitted by the release profile (identical body per code)',
})
@Controller('it-support/services')
@UseGuards(IctReleaseAuthorityGuard, SupabaseGuard, IctAdminCapabilityGuard)
export class IctServicesController {
  constructor(private readonly services: IctServicesService) {}

  @Get()
  @IctReleaseOperation('BP-ICT-SERVICE-INVENTORY-001')
  @RequireIctAdminCapability('ict.service.read')
  @ApiOperation({
    summary: 'List ICT service dependency records (owner/status metadata only)',
  })
  @ApiOkResponse({ type: IctServicePageDto })
  @ApiBadRequestResponse({ description: 'Invalid cursor or limit' })
  async list(
    @Request() req: IctAdminScopedRequest,
    @Query() query: IctServiceListQueryDto,
  ): Promise<IctServicePageDto> {
    return this.services.list(requireIctAdminScope(req), query);
  }

  @Post()
  @IctReleaseOperation('BP-ICT-SERVICE-INVENTORY-001')
  @RequireIctAdminCapability('ict.service.write')
  @Throttle({ long: { limit: 30, ttl: 60000 } })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({
    summary:
      'Register an ICT service dependency record; grants no activation or secret access',
  })
  @ApiCreatedResponse({ type: IctServiceRecordResponseDto })
  @ApiBadRequestResponse({
    description:
      'Validation failed (including a secret-shaped or unapproved reference)',
  })
  @ApiConflictResponse({ description: 'Intent reused for a different request' })
  async create(
    @Request() req: IctAdminScopedRequest,
    @Headers('idempotency-key') key: string | undefined,
    @Headers('x-idempotency-key') legacyKey: string | undefined,
    @Body() dto: IctServiceCreateDto,
  ): Promise<IctServiceRecordResponseDto> {
    requireIctIdempotencyKey(key, legacyKey);
    return this.services.create(requireIctAdminScope(req), dto);
  }

  @Patch(':serviceId')
  @IctReleaseOperation('BP-ICT-SERVICE-INVENTORY-001')
  @RequireIctAdminCapability('ict.service.write')
  @Throttle({ long: { limit: 30, ttl: 60000 } })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiOperation({
    summary:
      'Update an ICT service dependency record (compare-and-set on version)',
  })
  @ApiOkResponse({ type: IctServiceRecordResponseDto })
  @ApiBadRequestResponse({
    description:
      'Validation failed (including a secret-shaped or unapproved reference)',
  })
  @ApiConflictResponse({
    description: 'Version conflict or intent reused for a different request',
  })
  async update(
    @Request() req: IctAdminScopedRequest,
    @Param('serviceId', ParseUUIDPipe) serviceId: string,
    @Headers('idempotency-key') key: string | undefined,
    @Headers('x-idempotency-key') legacyKey: string | undefined,
    @Body() dto: IctServiceUpdateDto,
  ): Promise<IctServiceRecordResponseDto> {
    requireIctIdempotencyKey(key, legacyKey);
    return this.services.update(requireIctAdminScope(req), serviceId, dto);
  }
}
