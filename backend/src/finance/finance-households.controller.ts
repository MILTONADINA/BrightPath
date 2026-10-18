import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Req,
  UseGuards,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { FinanceHouseholdsService } from './finance-households.service';
import { CreateHouseholdDto, UpdateHouseholdDto } from './dto/household.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { requireActorId } from '../common/require-actor-id';

const FIN_ROLES = [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR];

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance/households')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceHouseholdsController {
  constructor(private readonly households: FinanceHouseholdsService) {}

  private sub(req: RoleScopedRequest): string {
    return requireActorId(req.user?.sub);
  }

  @Get()
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'List fee households' })
  list(@Req() req: RoleScopedRequest, @Query() query: PaginationQueryDto = {}) {
    return this.households.list(this.sub(req), query, req.organizationScope);
  }

  @Post()
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Create a household' })
  create(@Req() req: RoleScopedRequest, @Body() dto: CreateHouseholdDto) {
    return this.households.create(this.sub(req), dto, req.organizationScope);
  }

  @Patch(':id')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Update a household' })
  @ApiParam({ name: 'id', format: 'uuid' })
  update(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateHouseholdDto,
  ) {
    return this.households.update(
      this.sub(req),
      id,
      dto,
      req.organizationScope,
    );
  }
}
