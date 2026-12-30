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
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { RequireMfaProof } from '../auth/mfa-proof.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestGrantPrincipalId } from '../common/request-identity';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import {
  OfflineBoundaryCreateDto,
  OfflineBoundaryListQueryDto,
} from './dto/offline-boundary-admin.dto';
import {
  OfflineOperationOptionsDto,
  OfflineVersionDto,
  OfflineVersionPageDto,
} from './dto/offline-boundary-admin-response.dto';
import { OfflineBoundaryAdminService } from './offline-boundary-admin.service';

/**
 * Feature 27 FR-016: published offline versions. Live platform operators with a
 * second factor only; every handler refuses a support session.
 */
@ApiTags('Offline Boundaries')
@ApiBearerAuth('supabase-jwt')
@Controller('platform/offline-boundaries')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
export class OfflineBoundaryAdminController {
  constructor(private readonly boundaries: OfflineBoundaryAdminService) {}

  @Get()
  @RequireMfaProof()
  @ApiOperation({ summary: 'List offline boundary versions (max 100)' })
  @ApiOkResponse({ type: OfflineVersionPageDto })
  list(@Query() query: OfflineBoundaryListQueryDto, @Req() req: Request) {
    requestGrantPrincipalId(req);
    return this.boundaries.list(query);
  }

  @Get('options')
  @RequireMfaProof()
  @ApiOperation({ summary: 'List the operations that can be named offline' })
  @ApiOkResponse({ type: OfflineOperationOptionsDto })
  options(@Req() req: Request) {
    requestGrantPrincipalId(req);
    return this.boundaries.options();
  }

  @Post()
  @RequireMfaProof()
  @ApiOperation({ summary: 'Publish an offline version of one operation' })
  @ApiCreatedResponse({ type: OfflineVersionDto })
  publish(@Body() dto: OfflineBoundaryCreateDto, @Req() req: Request) {
    return this.boundaries.publish(
      requestGrantPrincipalId(req),
      dto.catalogue_operation_id,
    );
  }

  @Post(':id/withdrawal')
  @RequireMfaProof()
  @ApiOperation({ summary: 'Withdraw the open version at once' })
  @ApiCreatedResponse({ type: OfflineVersionDto })
  withdraw(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.boundaries.withdraw(requestGrantPrincipalId(req), id);
  }
}
