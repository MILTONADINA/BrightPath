import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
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
} from '@nestjs/swagger';
import { AssetsStoresService } from './assets-stores.service';
import { LegacyStoresWriter } from './journeys/asj-legacy-patch.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  CreateStoreTransactionDto,
  UpdateStoreItemDto,
  ProcessRequisitionDto,
} from './dto/stores.dto';

/**
 * AssetsStoresController — Storekeeper Dashboard endpoints (R5-04), wired to the
 * store_items / store_transactions / store_requisitions tables. tenant_id is
 * resolved from the JWT only. Registered BEFORE AssetsController so /assets/
 * stores/* is not shadowed by AssetsController's /assets/:id route.
 */
@ApiTags('Assets')
@ApiBearerAuth('supabase-jwt')
@Controller('assets')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssetsStoresController {
  constructor(private readonly service: AssetsStoresService) {}

  @Get('stores/stats')
  @Roles(UserRole.ADMIN, UserRole.STORE_KEEPER)
  @ApiOperation({ summary: 'Storekeeper dashboard summary stats' })
  @ApiResponse({ status: 200, description: 'Stores stats' })
  getStats(@Request() req: { user: { sub: string } }) {
    return this.service.getStats(req.user.sub);
  }

  @Get('stores/items')
  @Roles(UserRole.ADMIN, UserRole.STORE_KEEPER)
  @ApiOperation({ summary: 'List store items' })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @ApiQuery({ name: 'page', required: false })
  listItems(
    @Request() req: { user: { sub: string } },
    @Query('search') search?: string,
    // Validate as an int so a non-numeric ?limit 400s instead of forwarding
    // NaN into the raw-SQL LIMIT clause.
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
    @Query('page', new ParseIntPipe({ optional: true })) page?: number,
  ) {
    return this.service.listItems(req.user.sub, search, limit, page);
  }

  @Get('stores/items/:id')
  @Roles(UserRole.ADMIN, UserRole.STORE_KEEPER)
  @ApiOperation({ summary: 'Get a single store item' })
  @ApiParam({ name: 'id', format: 'uuid' })
  getItem(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { sub: string } },
  ) {
    return this.service.getItem(req.user.sub, id);
  }

  // FR-016: delegates to the Feature 59 ledger (absent) -> disabled.
  @LegacyStoresWriter('legacy.stores.item.quantity')
  @Patch('stores/items/:id')
  @Roles(UserRole.ADMIN, UserRole.STORE_KEEPER)
  @ApiOperation({
    summary: 'Retired: on-hand is a ledger projection and is never set',
    deprecated: true,
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 422, description: 'STOCK.PROJECTION.READ_ONLY' })
  updateItem(
    @Param('id', ParseUUIDPipe) _id: string,
    @Body() _data: UpdateStoreItemDto,
  ): never {
    return this.service.refuseBalanceOverwrite();
  }

  @Get('stores/transactions')
  @Roles(UserRole.ADMIN, UserRole.STORE_KEEPER)
  @ApiOperation({ summary: 'List recent store transactions' })
  @ApiQuery({ name: 'limit', required: false })
  listTransactions(
    @Request() req: { user: { sub: string } },
    // Mirror listItems: a non-numeric ?limit 400s instead of forwarding NaN
    // into the raw-SQL LIMIT clause.
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ) {
    return this.service.listTransactions(req.user.sub, limit);
  }

  // FR-016: delegates to the Feature 59 ledger (absent) -> disabled.
  @LegacyStoresWriter('legacy.stores.transaction')
  @Post('stores/transactions')
  @Roles(UserRole.ADMIN, UserRole.STORE_KEEPER)
  @ApiOperation({ summary: 'Record a store stock movement' })
  @ApiResponse({ status: 201, description: 'Transaction recorded' })
  @ApiResponse({ status: 422, description: 'STOCK.BALANCE.NEGATIVE' })
  createTransaction(
    @Body() data: CreateStoreTransactionDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.service.createTransaction(req.user.sub, data);
  }

  @Get('stores/requisitions')
  @Roles(UserRole.ADMIN, UserRole.STORE_KEEPER)
  @ApiOperation({ summary: 'List store requisitions' })
  @ApiQuery({ name: 'status', required: false })
  listRequisitions(
    @Request() req: { user: { sub: string } },
    @Query('status') status?: string,
  ) {
    return this.service.listRequisitions(req.user.sub, status);
  }

  // FR-016: delegates to the Feature 59 ledger (absent) -> disabled.
  @LegacyStoresWriter('legacy.stores.requisition.update')
  @Patch('stores/requisitions/:id')
  @Roles(UserRole.ADMIN, UserRole.STORE_KEEPER)
  @ApiOperation({ summary: 'Approve / reject a store requisition' })
  @ApiParam({ name: 'id', format: 'uuid' })
  processRequisition(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: ProcessRequisitionDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.service.processRequisition(req.user.sub, id, data.status);
  }
}
