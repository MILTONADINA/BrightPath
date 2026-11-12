import {
  Controller,
  HttpCode,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AssetStockReconciliationService } from './asset-stock-reconciliation.service';
import { AssetStockReconciliationResultDto } from './dto/stores.dto';

type Req = { user: { sub: string } };

/**
 * FR-009 admin trigger for the stock projection reconciliation job. It only
 * reads and emits signals (no stored state changes), so a repeat is harmless.
 * Authority is the capability `asset.stock.projection.reconcile`, which has no
 * grant source yet (OWNER-GRANT-001): every caller is refused until one exists.
 */
@ApiTags('Assets')
@ApiBearerAuth('supabase-jwt')
@Controller('assets/stores')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssetStockReconciliationController {
  constructor(private readonly service: AssetStockReconciliationService) {}

  @Post('projection/reconcile')
  @HttpCode(200)
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Compare each store item projection with its ledger sum; signal mismatches',
  })
  @ApiOkResponse({ type: AssetStockReconciliationResultDto })
  @ApiResponse({ status: 403, description: 'AUTH.ROLE.INSUFFICIENT' })
  reconcile(@Request() req: Req): Promise<AssetStockReconciliationResultDto> {
    return this.service.reconcileForActor(req.user.sub);
  }
}
