import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { Roles } from '../auth/roles.decorator';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityFacultyVersionsService } from './university-faculty-versions.service';
import {
  InstitutionModelFacultyVersionCreateDto,
  InstitutionModelFacultyVersionDto,
  InstitutionModelFacultyVersionPageDto,
  InstitutionModelVersionPageQueryDto,
  InstitutionModelVersionPublishDto,
} from './dto/university-structure-versions.dto';
import {
  ApiTertiaryMutationSuccess,
  ApiTertiaryReadOk,
  requireTertiaryIdempotencyKey,
} from './university-tertiary-http.helper';
import { TERTIARY_STRUCTURE_ROLES } from './university-tertiary-roles';

/**
 * features/feature-62 FR-016 / US-62.7. The route roles only route the
 * request; the service requires an explicit capability grant (deny by
 * default) and the exact school leaf of the faculty.
 */
@ApiTags('University structure versions')
@Controller('university/faculties')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityFacultyVersionsController {
  constructor(private readonly versions: UniversityFacultyVersionsService) {}

  @AdmitsSchoolGrant('tertiary.structure.faculty_version.create')
  @Post(':id/versions')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...TERTIARY_STRUCTURE_ROLES)
  @ApiParam({ name: 'id', format: 'uuid', description: 'Stable faculty id' })
  @ApiOperation({
    summary:
      'Create an immutable faculty draft or a linked superseding draft (idempotent by intent_id)',
  })
  @ApiTertiaryMutationSuccess(
    InstitutionModelFacultyVersionDto,
    'The draft (a retry returns the same draft)',
    409,
  )
  createDraft(
    @Req() req: RoleScopedRequest,
    @Headers('idempotency-key') key: string | undefined,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: InstitutionModelFacultyVersionCreateDto,
  ): Promise<InstitutionModelFacultyVersionDto> {
    requireTertiaryIdempotencyKey(key);
    return this.versions.createDraft(
      universityAuthorizationContext(req),
      id,
      dto,
    );
  }

  @AdmitsSchoolGrant('tertiary.structure.faculty_version.publish')
  @Post(':id/versions/:versionId/publish')
  @HttpCode(HttpStatus.OK)
  @Roles(...TERTIARY_STRUCTURE_ROLES)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'versionId', format: 'uuid' })
  @ApiOperation({
    summary:
      'Publish the latest faculty draft (a separate transition; grants nothing)',
  })
  @ApiTertiaryMutationSuccess(
    InstitutionModelFacultyVersionDto,
    'The published version',
    409,
  )
  publish(
    @Req() req: RoleScopedRequest,
    @Headers('idempotency-key') key: string | undefined,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Body() dto: InstitutionModelVersionPublishDto,
  ): Promise<InstitutionModelFacultyVersionDto> {
    requireTertiaryIdempotencyKey(key);
    return this.versions.publish(
      universityAuthorizationContext(req),
      id,
      versionId,
      dto,
    );
  }

  @AdmitsSchoolGrant('tertiary.structure.faculty_version.read')
  @Get(':id/versions')
  @Roles(...TERTIARY_STRUCTURE_ROLES)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({
    summary: 'Faculty version history, newest first (keyset, limit <= 100)',
  })
  @ApiTertiaryReadOk(
    InstitutionModelFacultyVersionPageDto,
    'Version history page',
  )
  history(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: InstitutionModelVersionPageQueryDto,
  ): Promise<InstitutionModelFacultyVersionPageDto> {
    return this.versions.history(
      universityAuthorizationContext(req),
      id,
      query,
    );
  }
}
