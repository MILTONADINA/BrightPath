import { RetiredSchoolCreation } from '../tenancy-lifecycle/retired-school-write.guard';
import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { INSTITUTION_SETUP_ROUTE_ROLES } from '../common/capabilities/institution-model-setup.capabilities';
import { OrganizationInstitutionsService } from './organization-institutions.service';
import { OrganizationInstitutionsTaxonomyService } from './organization-institutions-taxonomy.service';
import {
  requireIdempotencyKey,
  setupActorOf,
} from './organization-institutions-scope.helper';
import {
  InstitutionModelAppendTaxonomyDto,
  InstitutionModelCreateInstitutionDto,
  InstitutionModelInstitutionResponseDto,
  InstitutionModelKeysetQueryDto,
  InstitutionModelOperationAccessResponseDto,
  InstitutionModelTaxonomyPageDto,
  InstitutionModelTaxonomyVersionResponseDto,
} from './dto/organization-institutions.dto';

const IDEMPOTENCY_HEADER = {
  name: 'Idempotency-Key',
  required: true,
  description:
    'Bound to intent_id; a reused key with a different body answers 409.',
};

/** Feature 62 FR-003 / FR-004: institution creation and taxonomy versions. */
@ApiTags('Organization institutions')
@Controller('organization/institutions')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...INSTITUTION_SETUP_ROUTE_ROLES)
export class OrganizationInstitutionsController {
  constructor(
    private readonly institutions: OrganizationInstitutionsService,
    private readonly taxonomy: OrganizationInstitutionsTaxonomyService,
  ) {}

  @Post()
  @UseGuards(RetiredSchoolCreation)
  @HttpCode(201)
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiOperation({
    summary:
      'Create an institution as one school leaf + one schools profile + taxonomy version 1 (422 LEAF_TYPE_INVALID for any other leaf type)',
  })
  @ApiCreatedResponse({ type: InstitutionModelInstitutionResponseDto })
  create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: InstitutionModelCreateInstitutionDto,
    @Headers('idempotency-key') key?: string,
    @Headers('x-idempotency-key') legacyKey?: string,
  ) {
    return this.institutions.create(
      setupActorOf(req),
      dto,
      requireIdempotencyKey(key ?? legacyKey),
    );
  }

  @Post(':id/taxonomy-versions')
  @HttpCode(201)
  @ApiHeader(IDEMPOTENCY_HEADER)
  @ApiParam({ name: 'id', format: 'uuid', description: 'Leaf organization id' })
  @ApiOperation({
    summary:
      'Append a taxonomy version (classification only; enables no operation)',
  })
  @ApiCreatedResponse({ type: InstitutionModelTaxonomyVersionResponseDto })
  appendTaxonomy(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: InstitutionModelAppendTaxonomyDto,
    @Headers('idempotency-key') key?: string,
    @Headers('x-idempotency-key') legacyKey?: string,
  ) {
    return this.taxonomy.append(
      setupActorOf(req),
      id,
      dto,
      requireIdempotencyKey(key ?? legacyKey),
    );
  }

  @Get(':id/taxonomy-versions')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({ summary: 'Taxonomy version history (keyset, limit <= 100)' })
  @ApiOkResponse({ type: InstitutionModelTaxonomyPageDto })
  listTaxonomy(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: InstitutionModelKeysetQueryDto,
  ) {
    return this.taxonomy.list(setupActorOf(req), id, query);
  }

  @Get(':id/operations/:operation/access')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'operation', description: 'Exact catalogue operation id' })
  @ApiOperation({
    summary:
      'Access verdict for one exact operation; a taxonomy value never admits an operation',
  })
  @ApiOkResponse({ type: InstitutionModelOperationAccessResponseDto })
  operationAccess(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('operation') operation: string,
  ) {
    return this.taxonomy.operationAccess(
      setupActorOf(req),
      id,
      operation.slice(0, 200),
    );
  }
}
