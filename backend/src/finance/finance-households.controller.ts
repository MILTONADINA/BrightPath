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
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { Request } from 'express';
import { FinanceHouseholdsService } from './finance-households.service';
import { CreateHouseholdDto, UpdateHouseholdDto } from './dto/household.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

const FIN_ROLES = [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR];

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance/households')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceHouseholdsController {
  constructor(private readonly households: FinanceHouseholdsService) {}

  private sub(req: Request): string {
    return req.user?.sub ?? '';
  }

  @Get()
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'List fee households' })
  list(@Req() req: Request) {
    return this.households.list(this.sub(req));
  }

  @Post()
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Create a household' })
  create(@Req() req: Request, @Body() dto: CreateHouseholdDto) {
    return this.households.create(this.sub(req), dto);
  }

  @Patch(':id')
  @Roles(...FIN_ROLES)
  @ApiOperation({ summary: 'Update a household' })
  @ApiParam({ name: 'id', format: 'uuid' })
  update(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateHouseholdDto,
  ) {
    return this.households.update(this.sub(req), id, dto);
  }
}
