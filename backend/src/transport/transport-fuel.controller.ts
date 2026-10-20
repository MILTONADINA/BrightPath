import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { TransportBearerAuth } from './transport-tenant-controller.swagger';
import { TransportFuelService } from './transport-fuel.service';
import { CreateFuelLogDto, ListLimitQueryDto } from './dto/transport-trips.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import {
  TransportFuelCreateResponse,
  TransportFuelListResponse,
} from './transport-money.swagger';

/** Transport fuel logs (portal /transport/fuel-logs). */
@ApiTags('Transport')
@TransportBearerAuth()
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
  @TransportFuelListResponse()
  list(@Req() req: AuthenticatedRequest, @Query() query: ListLimitQueryDto) {
    return this.service.list(requireActorId(req.user?.sub), query.limit ?? 20);
  }

  @Post()
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TRANSPORT_OFFICER,
  )
  @TransportFuelCreateResponse()
  create(@Req() req: AuthenticatedRequest, @Body() dto: CreateFuelLogDto) {
    return this.service.create(requireActorId(req.user?.sub), dto);
  }
}
