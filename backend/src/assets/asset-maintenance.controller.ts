import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ApiModelReadOk } from './asset-stock-model-docs.helper';
import { AssetMaintenanceService } from './asset-maintenance.service';
import { AssetMaintenancePageDto } from './dto/asset-maintenance.dto';
import { AssetStockModelPageQueryDto } from './dto/asset-stock-model.dto';

type Req = { user: { sub: string } };

/**
 * FR-006 / US-59.3: GET /assets/:id/maintenance. @Roles is a coarse pre-filter
 * only; the authority is the leaf-scoped capability resolved in the service.
 * Registered before AssetsController.
 */
@ApiTags('Assets')
@ApiBearerAuth('supabase-jwt')
@Controller('assets')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.MAINTENANCE_OFFICER)
export class AssetMaintenanceController {
  constructor(private readonly service: AssetMaintenanceService) {}

  @Get(':id/maintenance')
  @ApiModelReadOk(
    'Work orders for one asset with their completion chains (page <= 100); corrections supersede, never overwrite',
    AssetMaintenancePageDto,
    'ASSET.REGISTER.NOT_FOUND',
  )
  maintenance(
    @Request() req: Req,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() q: AssetStockModelPageQueryDto,
  ): Promise<AssetMaintenancePageDto> {
    return this.service.maintenance(req.user.sub, id, q);
  }
}
