import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Put,
  Query,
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
import {
  DiscardRegistrationDraftDto,
  DraftScopeDto,
  SaveRegistrationDraftDto,
} from './dto/tertiary-registration-draft.dto';
import { UniversityRegistrationDraftService } from './university-registration-draft.service';
import { UniversityRegistrationDraftDiscardService } from './university-registration-draft-discard.service';
import { UniversityRegistrationDraftReadService } from './university-registration-draft-read.service';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityTertiaryRegistrationDraftView } from './dto/university-tertiary-registration-response.dto';

/**
 * Route access only. A learner drafts for themself; any other caller is a
 * delegated allocation actor and needs TERTIARY_DRAFT_DELEGATE. The learner
 * surface itself is not exposed here (LB-08).
 */
const DRAFT_ROUTE_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
] as const;

/**
 * TertiaryRegistrationDraftController — FR-023 / BP-TERTIARY-REGISTRATION-DRAFT-001.
 * Advisory server drafts only; the final submit is the registration commit, never
 * this route.
 */
@ApiTags('Tertiary Registration')
@ApiBearerAuth('supabase-jwt')
@Controller('tertiary/registration-drafts')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...DRAFT_ROUTE_ROLES)
export class TertiaryRegistrationDraftController {
  constructor(
    private readonly drafts: UniversityRegistrationDraftService,
    private readonly discarding: UniversityRegistrationDraftDiscardService,
    private readonly reads: UniversityRegistrationDraftReadService,
  ) {}

  @Put()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Create or replace the one server draft; reserves nothing and shows advisory conflicts and load (FR-023)',
  })
  @ApiResponse({
    status: 200,
    type: UniversityTertiaryRegistrationDraftView,
    description: 'Draft saved or replayed',
  })
  @ApiResponse({
    status: 403,
    description: 'Wrong learner or school, not delegated',
  })
  @ApiResponse({
    status: 409,
    description: 'Stale draft base, reused intent or concurrent replacement',
  })
  @ApiResponse({
    status: 422,
    description: 'Forbidden choice mode, unavailable offering or no policy',
  })
  save(@Body() dto: SaveRegistrationDraftDto, @Req() req: RoleScopedRequest) {
    return this.drafts.save(universityAuthorizationContext(req), dto);
  }

  @Post('discard')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Discard the server draft (FR-023)' })
  @ApiResponse({
    status: 200,
    type: UniversityTertiaryRegistrationDraftView,
    description: 'Draft discarded or replayed',
  })
  @ApiResponse({
    status: 403,
    description: 'Wrong learner or school, not delegated',
  })
  @ApiResponse({ status: 409, description: 'Stale draft base' })
  @ApiResponse({ status: 422, description: 'No draft exists' })
  discard(
    @Body() dto: DiscardRegistrationDraftDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.discarding.discard(universityAuthorizationContext(req), dto);
  }

  @Get()
  @ApiOperation({
    summary:
      'Read the retained draft with advisory conflicts and exact load (FR-023)',
  })
  @ApiResponse({
    status: 200,
    type: UniversityTertiaryRegistrationDraftView,
    description: 'The draft, or status none',
  })
  @ApiResponse({
    status: 403,
    description: 'Wrong learner or school, not delegated',
  })
  read(@Query() query: DraftScopeDto, @Req() req: RoleScopedRequest) {
    return this.reads.read(universityAuthorizationContext(req), query);
  }
}
