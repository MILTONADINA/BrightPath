import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { UniversityPageQueryDto } from './dto/university-page.dto';
import { UniversityStructurePagesService } from './university-structure-pages.service';
import { requireTenantId } from '../common/require-tenant-id';

const STRUCTURE_READ_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.DEAN,
  UserRole.ASSOCIATE_DEAN,
  UserRole.REGISTRAR,
  UserRole.DEPARTMENT_CHAIR,
  UserRole.LECTURER,
] as const;

@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('university/structure')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityStructurePagesController {
  constructor(private readonly pages: UniversityStructurePagesService) {}

  @Get('faculties')
  @Roles(...STRUCTURE_READ_ROLES)
  @ApiOperation({ summary: 'Get a keyset page of active faculties' })
  faculties(@Req() req: Request, @Query() query: UniversityPageQueryDto) {
    return this.pages.faculties(requireTenantId(req.user?.tenant_id), query);
  }

  @Get('departments')
  @Roles(...STRUCTURE_READ_ROLES)
  @ApiOperation({ summary: 'Get a keyset page of active departments' })
  departments(@Req() req: Request, @Query() query: UniversityPageQueryDto) {
    return this.pages.departments(requireTenantId(req.user?.tenant_id), query);
  }
}
