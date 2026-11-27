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
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiConflictResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { Prisma } from '@prisma/client';
import { TvetService } from './tvet.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
// prettier-ignore
import { CreateCompetencyUnitDto, UpdateCompetencyUnitDto, CompetencyUnitsQueryDto } from './dto/tvet.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
// prettier-ignore
import { legacyUnitInPlaceRefusal, LEGACY_UNIT_OPERATION_DOC } from './tvet-competency.service';
const unitCaller = (req: Request) => ({
  actorUserId: requireActorId(req.user?.sub),
  roles:
    (req as Request & { authorizedRoles?: string[] }).authorizedRoles ??
    req.userRoles,
});

@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tvet')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetController {
  constructor(private readonly tvetService: TvetService) {}

  // ========== COMPETENCY UNITS ==========
  @Post('competency-units')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TVET_PRINCIPAL)
  @ApiOperation({ summary: 'Create a competency unit' })
  createCompetencyUnit(
    @Body() dto: CreateCompetencyUnitDto,
    @Req() req: Request,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    // R55-sib: typed (not `as unknown`) so a phantom DTO field now fails tsc.
    // CreateCompetencyUnitDto's field names match competency_units 1:1.
    const data: Prisma.competency_unitsUncheckedCreateInput = {
      ...dto,
      tenant_id: tenantId,
    };
    return this.tvetService.createCompetencyUnit(data, unitCaller(req));
  }

  @Get('competency-units')
  // INV-AUTHZ-002: TVET_REGISTRAR is assignable (getStaffRoles(); ROLE_HIERARCHY
  // level 20 clears a PRINCIPAL's ceiling on the invitation path) and the portal
  // routes it to /tvet/principal/dashboard advertising manage_student_records /
  // process_transcripts — a competency-based transcript IS the list of units a
  // trainee was assessed against, so the registrar must be able to READ them.
  // Authoring the curriculum stays with ADMIN/PRINCIPAL/TVET_PRINCIPAL.
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TVET_PRINCIPAL,
    UserRole.TVET_DEPUTY,
    UserRole.TVET_REGISTRAR,
    UserRole.HOD_TVET,
    UserRole.TEACHER,
    UserRole.INSTRUCTOR,
  )
  @ApiOperation({ summary: 'List competency units' })
  findAllCompetencyUnits(
    @Req() req: Request,
    @Query() query: CompetencyUnitsQueryDto,
  ) {
    return this.tvetService.findAllCompetencyUnits(
      requireTenantId(req.user?.tenant_id),
      query,
      unitCaller(req),
    );
  }

  @Get('competency-units/:id')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TVET_PRINCIPAL,
    UserRole.TVET_DEPUTY,
    UserRole.TVET_REGISTRAR,
    UserRole.HOD_TVET,
    UserRole.TEACHER,
    UserRole.INSTRUCTOR,
  )
  @ApiOperation({ summary: 'Get competency unit by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  findCompetencyUnit(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    return this.tvetService.findCompetencyUnitById(
      id,
      requireTenantId(req.user?.tenant_id),
      unitCaller(req),
    );
  }

  // FR-014: unit versions are immutable; both legacy routes refuse before any
  // domain read (signatures kept for the expand step).
  @Patch('competency-units/:id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TVET_PRINCIPAL)
  @ApiOperation(LEGACY_UNIT_OPERATION_DOC)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiConflictResponse({ description: 'COMPETENCY.UNIT_VERSION_CONFLICT' })
  updateCompetencyUnit(
    @Param('id', ParseUUIDPipe) _id: string,
    @Body() _dto: UpdateCompetencyUnitDto,
    @Req() _req: Request,
  ): never {
    throw legacyUnitInPlaceRefusal('update');
  }

  @Delete('competency-units/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation(LEGACY_UNIT_OPERATION_DOC)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiConflictResponse({ description: 'COMPETENCY.UNIT_VERSION_CONFLICT' })
  deleteCompetencyUnit(
    @Param('id', ParseUUIDPipe) _id: string,
    @Req() _req: Request,
  ): never {
    throw legacyUnitInPlaceRefusal('delete');
  }
}
