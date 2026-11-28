import { Body, Controller, Post, Request, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AssetCustodyService } from './asset-custody.service';
import { CustodyHandoverDto } from './dto/asset-custody.dto';
import { ASSET_ADMIN_ROLES } from './assets-policy.roles';
import { AssetCustodyHandoverResultDto } from './dto/asset-custody-ownership-response.dto';

/** FR-007: custody handover (distinct from ownership transfer, FR-008). */
@ApiTags('Assets')
@ApiBearerAuth('supabase-jwt')
@Controller('assets')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssetCustodyController {
  constructor(private readonly service: AssetCustodyService) {}

  @Post('custody-handovers')
  @Roles(...ASSET_ADMIN_ROLES)
  @ApiOperation({
    summary:
      'Hand asset custody from a source school leaf to a destination leaf (release and receipt legs); legal ownership unchanged',
  })
  @ApiResponse({
    status: 201,
    type: AssetCustodyHandoverResultDto,
    description: 'Handover recorded',
  })
  @ApiResponse({
    status: 409,
    description: 'ASSET.CUSTODY.STALE or intent conflict',
  })
  handover(
    @Request() req: { user: { sub: string } },
    @Body() dto: CustodyHandoverDto,
  ) {
    return this.service.handover(req.user.sub, dto);
  }
}
