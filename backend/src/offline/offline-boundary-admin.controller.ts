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
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { RequireMfaProof } from '../auth/mfa-proof.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestGrantPrincipalId } from '../common/request-identity';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import {
  OfflineBoundaryCreateDto,
  OfflineBoundaryEndDto,
  OfflineBoundaryListQueryDto,
} from './dto/offline-boundary-admin.dto';
import { OfflineBoundaryAdminService } from './offline-boundary-admin.service';

/** Feature 27: offline boundary rows. Platform operators only. */
@ApiTags('Offline Boundaries')
@ApiBearerAuth('supabase-jwt')
@Controller('platform/offline-boundaries')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
export class OfflineBoundaryAdminController {
  constructor(private readonly boundaries: OfflineBoundaryAdminService) {}

  @Get()
  @ApiOperation({ summary: 'List offline boundary rows (max 100)' })
  list(@Query() query: OfflineBoundaryListQueryDto) {
    return this.boundaries.list(query);
  }

  @Post()
  @RequireMfaProof()
  @ApiOperation({ summary: 'Add an offline boundary row' })
  create(@Body() dto: OfflineBoundaryCreateDto, @Req() req: Request) {
    return this.boundaries.create(requestGrantPrincipalId(req), dto);
  }

  @Post(':id/end')
  @RequireMfaProof()
  @ApiOperation({ summary: 'End an open offline boundary row' })
  end(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: OfflineBoundaryEndDto,
    @Req() req: Request,
  ) {
    return this.boundaries.end(
      requestGrantPrincipalId(req),
      id,
      dto.effective_to,
    );
  }
}
