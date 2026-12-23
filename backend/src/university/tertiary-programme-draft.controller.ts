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
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateProgrammeDraftVersionDto } from './dto/tertiary-programme-draft.dto';
import { UniversityProgrammeDraftService } from './university-programme-draft.service';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityTertiaryProgrammeDraftView } from './dto/university-tertiary-response.dto';

const PROGRAMME_DRAFT_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
] as const;

/**
 * TertiaryProgrammeDraftController — FR-019 / BP-TERTIARY-PROGRAMME-VERSION-001.
 * A programme draft is a catalogue definition: it is not an offering, a
 * registration or a published catalogue (FR-021 publication is separate).
 */
@ApiTags('Tertiary Catalogue')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary/programme-drafts')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryProgrammeDraftController {
  constructor(private readonly service: UniversityProgrammeDraftService) {}

  @Post('versions')
  @Roles(...PROGRAMME_DRAFT_ROLES)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Create or supersede one immutable same-leaf programme draft version (FR-019)',
  })
  @ApiResponse({
    status: 200,
    type: UniversityTertiaryProgrammeDraftView,
    description: 'Version applied or replayed',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({
    status: 404,
    description: 'The programme record is not one of this school',
  })
  @ApiResponse({
    status: 409,
    description: 'Stale base or reused intent',
  })
  @ApiResponse({
    status: 422,
    description:
      'Programme not published or not offered, unknown or cross-school component, missing rule provenance or invalid interval',
  })
  createVersion(
    @Body() dto: CreateProgrammeDraftVersionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.createVersion(universityAuthorizationContext(req), dto);
  }
}
