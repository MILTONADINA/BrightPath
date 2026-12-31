import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PublishCatalogueClosureDto } from './dto/tertiary-catalogue-publication.dto';
import { UniversityCataloguePublicationService } from './university-catalogue-publication.service';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityTertiaryCataloguePublicationView } from './dto/university-tertiary-response.dto';

const CATALOGUE_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
] as const;

/**
 * TertiaryCataloguePublicationController — FR-021 / BP-TERTIARY-CATALOGUE-PUBLICATION-001.
 * Publishing a closure is a separate authority from editing drafts: it never edits
 * a draft, and a publisher who authored a manifest draft is refused.
 */
@ApiTags('Tertiary Catalogue')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary/catalogue-publications')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryCataloguePublicationController {
  constructor(
    private readonly service: UniversityCataloguePublicationService,
  ) {}

  @Post()
  @Roles(...CATALOGUE_ROLES)
  @AdmitsSchoolGrant('tertiary.programme.publish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Publish one reviewed, dependency-closed catalogue manifest atomically (FR-021)',
  })
  @ApiResponse({
    status: 200,
    type: UniversityTertiaryCataloguePublicationView,
    description: 'Closure published or replayed',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Publisher authority refused or school out of scope',
  })
  @ApiResponse({
    status: 409,
    description: 'Reused intent or concurrent change',
  })
  @ApiResponse({
    status: 422,
    description:
      'Unknown item, unreviewed component, wrong leaf or missing dependency',
  })
  publish(
    @Body() dto: PublishCatalogueClosureDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.publish(universityAuthorizationContext(req), dto);
  }
}
