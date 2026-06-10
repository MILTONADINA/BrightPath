import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ClinicService } from './clinic.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateClinicVisitDto, ClinicVisitQueryDto } from './dto/clinic.dto';

/**
 * Clinic visits — the school nurse's point-of-care log (native app primary
 * workflow). tenant_id + attended_by come from the JWT. Static routes
 * (today) are declared before the ':id' route so they aren't shadowed.
 */
@ApiTags('Clinic')
@ApiBearerAuth('supabase-jwt')
@Controller('clinic/visits')
@UseGuards(SupabaseGuard, RolesGuard)
export class ClinicController {
  constructor(private readonly clinicService: ClinicService) {}

  @Get('today')
  @Roles(UserRole.NURSE, UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: "Today's clinic visits" })
  today(@Request() req: { user: { sub: string } }) {
    return this.clinicService.today(req.user.sub);
  }

  @Get()
  @Roles(UserRole.NURSE, UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List clinic visits (paginated)' })
  list(
    @Query() query: ClinicVisitQueryDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.clinicService.list(req.user.sub, query);
  }

  @Get(':id')
  @Roles(UserRole.NURSE, UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get a clinic visit' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: { user: { sub: string } },
  ) {
    return this.clinicService.findOne(id, req.user.sub);
  }

  @Post()
  @Roles(UserRole.NURSE, UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Log a clinic visit (offline-capable)' })
  create(
    @Body() data: CreateClinicVisitDto,
    @Request() req: { user: { sub: string } },
  ) {
    return this.clinicService.create(data, req.user.sub);
  }
}
