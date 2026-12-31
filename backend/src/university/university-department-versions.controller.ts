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
import { UniversityDepartmentVersionsService } from './university-department-versions.service';
import {
  InstitutionModelDepartmentVersionCreateDto,
  InstitutionModelDepartmentVersionDto,
  InstitutionModelDepartmentVersionPageDto,
  InstitutionModelVersionPageQueryDto,
  InstitutionModelVersionPublishDto,
} from './dto/university-structure-versions.dto';
import {
  ApiTertiaryMutationSuccess,
  ApiTertiaryReadOk,
  requireTertiaryIdempotencyKey,
} from './university-tertiary-http.helper';
import { TERTIARY_STRUCTURE_ROLES } from './university-tertiary-roles';

/** features/feature-62 FR-017 / US-62.7: department/trade versions. */
@ApiTags('University structure versions')
@Controller('university/departments')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityDepartmentVersionsController {
  constructor(private readonly versions: UniversityDepartmentVersionsService) {}

  @AdmitsSchoolGrant('tertiary.structure.department_version.create')
  @Post(':id/versions')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...TERTIARY_STRUCTURE_ROLES)
  @ApiParam({ name: 'id', format: 'uuid', description: 'Stable department id' })
  @ApiOperation({
    summary:
      'Create an immutable department draft or a linked move/rename version under the institution structure rule (idempotent by intent_id)',
  })
  @ApiTertiaryMutationSuccess(
    InstitutionModelDepartmentVersionDto,
    'The draft (a retry returns the same draft)',
    409,
    422,
  )
  createDraft(
    @Req() req: RoleScopedRequest,
    @Headers('idempotency-key') key: string | undefined,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: InstitutionModelDepartmentVersionCreateDto,
  ): Promise<InstitutionModelDepartmentVersionDto> {
    requireTertiaryIdempotencyKey(key);
    return this.versions.createDraft(
      universityAuthorizationContext(req),
      id,
      dto,
    );
  }

  @AdmitsSchoolGrant('tertiary.structure.department_version.publish')
  @Post(':id/versions/:versionId/publish')
  @HttpCode(HttpStatus.OK)
  @Roles(...TERTIARY_STRUCTURE_ROLES)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'versionId', format: 'uuid' })
  @ApiOperation({
    summary: 'Publish the latest department draft (a separate transition)',
  })
  @ApiTertiaryMutationSuccess(
    InstitutionModelDepartmentVersionDto,
    'The published version',
    409,
  )
  publish(
    @Req() req: RoleScopedRequest,
    @Headers('idempotency-key') key: string | undefined,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('versionId', ParseUUIDPipe) versionId: string,
    @Body() dto: InstitutionModelVersionPublishDto,
  ): Promise<InstitutionModelDepartmentVersionDto> {
    requireTertiaryIdempotencyKey(key);
    return this.versions.publish(
      universityAuthorizationContext(req),
      id,
      versionId,
      dto,
    );
  }

  @AdmitsSchoolGrant('tertiary.structure.department_version.read')
  @Get(':id/versions')
  @Roles(...TERTIARY_STRUCTURE_ROLES)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({
    summary: 'Department version history, newest first (keyset, limit <= 100)',
  })
  @ApiTertiaryReadOk(
    InstitutionModelDepartmentVersionPageDto,
    'Version history page',
  )
  history(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: InstitutionModelVersionPageQueryDto,
  ): Promise<InstitutionModelDepartmentVersionPageDto> {
    return this.versions.history(
      universityAuthorizationContext(req),
      id,
      query,
    );
  }
}
