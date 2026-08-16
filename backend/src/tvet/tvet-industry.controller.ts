import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { TvetIndustryFacade } from './tvet-industry.facade';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  TVET_INDUSTRY_READ_ROLES,
  TVET_LEADER_ROLES,
  TVET_PARTNER_WRITE_ROLES,
} from './tvet-industry-roles';
import {
  CreateTradeDto,
  UpdateTradeDto,
  CreatePartnerDto,
  UpdatePartnerDto,
  PlacementsQueryDto,
  TvetCatalogQueryDto,
} from './dto/tvet.dto';

/** Handles TVET trades, industry partners, placements, and workload. */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetIndustryController {
  constructor(private readonly tvetService: TvetIndustryFacade) {}

  @Get('trades')
  @Roles(...TVET_INDUSTRY_READ_ROLES)
  @ApiOperation({ summary: 'List trades' })
  getTrades(@Req() req: Request, @Query() query?: TvetCatalogQueryDto) {
    return this.tvetService.getTrades(req.user?.tenant_id ?? '', query);
  }

  @Get('trades/:id')
  @Roles(...TVET_INDUSTRY_READ_ROLES)
  @ApiOperation({ summary: 'Get trade by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  getTradeById(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.tvetService.getTradeById(id, req.user?.tenant_id ?? '');
  }

  @Post('trades')
  @Roles(...TVET_LEADER_ROLES)
  @ApiOperation({ summary: 'Create a trade department' })
  createTrade(@Req() req: Request, @Body() dto: CreateTradeDto) {
    return this.tvetService.createTrade(req.user?.tenant_id ?? '', dto);
  }

  @Patch('trades/:id')
  @Roles(...TVET_LEADER_ROLES)
  @ApiOperation({ summary: 'Update a trade' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updateTrade(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
    @Body() dto: UpdateTradeDto,
  ) {
    return this.tvetService.updateTrade(id, req.user?.tenant_id ?? '', dto);
  }

  @Delete('trades/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a trade' })
  @ApiParam({ name: 'id', format: 'uuid' })
  deleteTrade(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.tvetService.deleteTrade(id, req.user?.tenant_id ?? '');
  }

  @Get('partners')
  @Roles(...TVET_INDUSTRY_READ_ROLES)
  @ApiOperation({ summary: 'List industry partners' })
  getPartners(@Req() req: Request, @Query() query?: TvetCatalogQueryDto) {
    return this.tvetService.getPartners(req.user?.tenant_id ?? '', query);
  }

  @Get('partners/:id')
  @Roles(...TVET_INDUSTRY_READ_ROLES)
  @ApiOperation({ summary: 'Get partner by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  getPartnerById(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.tvetService.getPartnerById(id, req.user?.tenant_id ?? '');
  }

  @Post('partners')
  @Roles(...TVET_PARTNER_WRITE_ROLES)
  @ApiOperation({ summary: 'Register an industry partner' })
  createPartner(@Req() req: Request, @Body() dto: CreatePartnerDto) {
    return this.tvetService.createPartner(req.user?.tenant_id ?? '', dto);
  }

  @Patch('partners/:id')
  @Roles(...TVET_PARTNER_WRITE_ROLES)
  @ApiOperation({ summary: 'Update a partner' })
  @ApiParam({ name: 'id', format: 'uuid' })
  updatePartner(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
    @Body() dto: UpdatePartnerDto,
  ) {
    return this.tvetService.updatePartner(id, req.user?.tenant_id ?? '', dto);
  }

  @Delete('partners/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Remove a partner' })
  @ApiParam({ name: 'id', format: 'uuid' })
  deletePartner(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.tvetService.deletePartner(id, req.user?.tenant_id ?? '');
  }

  @Get('placements')
  @Roles(...TVET_INDUSTRY_READ_ROLES)
  @ApiOperation({ summary: 'List industrial-attachment placements' })
  getPlacements(@Req() req: Request, @Query() query: PlacementsQueryDto) {
    return this.tvetService.getPlacements(req.user?.tenant_id ?? '', query.status, query); // prettier-ignore
  }

  @Get('instructors/workload')
  @Roles(
    ...TVET_LEADER_ROLES,
    UserRole.HOD_TVET,
    UserRole.TEACHER,
  )
  @ApiOperation({
    summary: 'Instructor workload (units & hours) by instructor',
  })
  getInstructorWorkload(@Req() req: Request) {
    return this.tvetService.getInstructorWorkload(req.user?.tenant_id ?? '');
  }
}
