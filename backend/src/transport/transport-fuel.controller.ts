import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { TransportFuelService } from './transport-fuel.service';
import { CreateFuelLogDto, ListLimitQueryDto } from './dto/transport-trips.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

/** Transport fuel logs (portal /transport/fuel-logs). */
@ApiTags('Transport')
@ApiBearerAuth('supabase-jwt')
@Controller('transport/fuel-logs')
@UseGuards(SupabaseGuard, RolesGuard)
export class TransportFuelController {
  constructor(private readonly service: TransportFuelService) {}

  @Get()
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TRANSPORT_OFFICER,
  )
  @ApiOperation({ summary: 'List fuel logs (most recent first)' })
  list(@Req() req: AuthenticatedRequest, @Query() query: ListLimitQueryDto) {
    return this.service.list(req.user.sub, query.limit ?? 15);
  }

  @Post()
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TRANSPORT_OFFICER,
  )
  @ApiOperation({ summary: 'Record a fuel log' })
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateFuelLogDto) {
    return this.service.create(req.user.sub, dto);
  }
}
