import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AssetOwnershipService } from './asset-ownership.service';
import {
  OwnershipApprovalDto,
  OwnershipRequestDto,
} from './dto/asset-ownership.dto';
import { ASSET_ADMIN_ROLES } from './assets-policy.roles';
import {
  AssetOwnershipRequestResultDto,
  AssetOwnershipTransactionResultDto,
} from './dto/asset-custody-ownership-response.dto';

/** FR-008: legal ownership transfer requests and their independent approval. */
@ApiTags('Assets')
@ApiBearerAuth('supabase-jwt')
@Controller('assets')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssetOwnershipController {
  constructor(private readonly service: AssetOwnershipService) {}

  @Post('ownership-transfers')
  @Roles(...ASSET_ADMIN_ROLES)
  @ApiOperation({
    summary:
      'Request a legal ownership change (separate from custody handover)',
  })
  @ApiResponse({
    status: 201,
    type: AssetOwnershipRequestResultDto,
    description: 'Ownership request recorded',
  })
  request(
    @Request() req: { user: { sub: string } },
    @Body() dto: OwnershipRequestDto,
  ) {
    return this.service.request(req.user.sub, dto);
  }

  @Post('ownership-transfers/:id/approval')
  @Roles(...ASSET_ADMIN_ROLES)
  @ApiOperation({
    summary:
      'Independently approve an ownership request (approver must differ from the requester)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: AssetOwnershipTransactionResultDto,
    description: 'Ownership transaction approved',
  })
  @ApiResponse({
    status: 403,
    description: 'ASSET.OWNERSHIP.SEPARATION_OF_DUTIES',
  })
  @ApiResponse({
    status: 409,
    description: 'ASSET.OWNERSHIP.STALE or already approved',
  })
  approve(
    @Request() req: { user: { sub: string } },
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: OwnershipApprovalDto,
  ) {
    return this.service.approve(req.user.sub, id, dto);
  }
}
