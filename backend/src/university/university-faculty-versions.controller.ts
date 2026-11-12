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
  TertiaryMutationDocs,
  TertiaryReadDocs,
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

  @Post(':id/versions')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...TERTIARY_STRUCTURE_ROLES)
  @ApiParam({ name: 'id', format: 'uuid', description: 'Stable faculty id' })
  @ApiOperation({
    summary:
      'Create an immutable faculty draft or a linked superseding draft (idempotent by intent_id)',
  })
  @TertiaryMutationDocs(
    InstitutionModelFacultyVersionDto,
    'The draft (a retry returns the same draft)',
    409,
  )
  createDraft(
    @Req() req: RoleScopedRequest,
    @Headers('idempotency-key') key: string | undefined,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: InstitutionModelFacultyVersionCreateDto,
  ) {
    requireTertiaryIdempotencyKey(key);
    return this.versions.createDraft(universityAuthorizationContext(req), id, dto);
  }

  @Post(':id/versions/:versionId/publish')
  @HttpCode(HttpStatus.OK)
  @Roles(...TERTIARY_STRUCTURE_ROLES)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'versionId', format: 'uuid' })
  @ApiOperation({
    summary:
      'Publish the latest faculty draft (a separate transition; grants nothing)',
  })
  @TertiaryMutationDocs(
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
  ) {
    requireTertiaryIdempotencyKey(key);
    return this.versions.publish(
      universityAuthorizationContext(req),
      id,
      versionId,
      dto,
    );
  }

  @Get(':id/versions')
  @Roles(...TERTIARY_STRUCTURE_ROLES)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({
    summary: 'Faculty version history, newest first (keyset, limit <= 100)',
  })
  @TertiaryReadDocs(InstitutionModelFacultyVersionPageDto, 'Version history page')
  history(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: InstitutionModelVersionPageQueryDto,
  ) {
    return this.versions.history(universityAuthorizationContext(req), id, query);
  }
}
