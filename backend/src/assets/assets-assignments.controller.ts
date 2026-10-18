import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AssetsService } from './assets.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AssignAssetDto, TransferAssetsDto } from './dto/assets.dto';
import { ASSET_ADMIN_ROLES } from './assets-policy.roles';

@ApiTags('Assets')
@ApiBearerAuth('supabase-jwt')
@Controller('assets')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssetsAssignmentsController {
  constructor(private readonly assetsService: AssetsService) {}

  // ========== ASSET ASSIGNMENTS ==========
  @Post(':id/assign')
  @Roles(...ASSET_ADMIN_ROLES)
  @ApiOperation({ summary: 'Assign asset to a user' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Asset assigned' })
  assignAsset(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: AssignAssetDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.assignAsset(id, data, req.user.sub);
  }

  @Post(':id/unassign')
  @Roles(...ASSET_ADMIN_ROLES)
  @ApiOperation({ summary: 'Unassign asset from user' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Asset unassigned' })
  unassignAsset(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.unassignAsset(id, req.user.sub);
  }

  @Post('transfer')
  @Roles(...ASSET_ADMIN_ROLES)
  @ApiOperation({ summary: 'Transfer assets between users' })
  @ApiResponse({ status: 200, description: 'Assets transferred' })
  transferAssets(
    @Body() data: TransferAssetsDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.assetsService.transferAssets(data.transfers, req.user.sub);
  }

  // ========== STATS ==========
  @Get('stats/overview')
  @Roles(...ASSET_ADMIN_ROLES)
  @ApiOperation({ summary: 'Get asset statistics' })
  @ApiResponse({ status: 200, description: 'Asset statistics' })
  getStats(@Request() req: { user: { sub: string } }) {
    return this.assetsService.getStats(req.user.sub);
  }
}
