import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { TransportTripsService } from './transport-trips.service';
import {
  CreateTripDto,
  ListLimitQueryDto,
  UpdateTripDto,
} from './dto/transport-trips.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

/** Transport trips (portal /transport/trips). */
@ApiTags('Transport')
@ApiBearerAuth('supabase-jwt')
@Controller('transport/trips')
@UseGuards(SupabaseGuard, RolesGuard)
export class TransportTripsController {
  constructor(private readonly service: TransportTripsService) {}

  @Get()
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TRANSPORT_OFFICER,
  )
  @ApiOperation({ summary: 'List trips (most recent first)' })
  list(@Req() req: AuthenticatedRequest, @Query() query: ListLimitQueryDto) {
    return this.service.list(req.user.sub, query.limit ?? 20);
  }

  @Get('today')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TRANSPORT_OFFICER,
  )
  @ApiOperation({ summary: "List today's trips" })
  today(@Req() req: AuthenticatedRequest) {
    return this.service.today(req.user.sub);
  }

  @Post()
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TRANSPORT_OFFICER,
  )
  @ApiOperation({ summary: 'Schedule a trip' })
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateTripDto) {
    return this.service.create(req.user.sub, dto);
  }

  @Patch(':id')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TRANSPORT_OFFICER,
  )
  @ApiOperation({ summary: 'Update a trip (status/fields)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  update(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTripDto,
  ) {
    return this.service.update(req.user.sub, id, dto);
  }
}
