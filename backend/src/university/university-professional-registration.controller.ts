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
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { UniversityProfessionalRegistrationService } from './university-professional-registration.service';
import {
  InstitutionModelReadinessDto,
  InstitutionModelRegistrationBindingDto,
  InstitutionModelRegistrationCaseCreateDto,
  InstitutionModelRegistrationCaseDto,
  InstitutionModelRegistrationEvidenceDto,
} from './dto/university-professional-registration.dto';
import {
  ApiTertiaryMutationSuccess,
  ApiTertiaryReadOk,
  requireTertiaryIdempotencyKey,
} from './university-tertiary-http.helper';
import { TERTIARY_REGISTRATION_PREPARATION_ROLES } from './university-tertiary-roles';

/**
 * features/feature-62 FR-019 / US-62.8: professional-registration
 * PREPARATION. Disabled by its own profile row (O-62-5) and capability-gated
 * (deny by default). Nothing here submits to a regulator or claims
 * eligibility, registration or a licence.
 */
@ApiTags('University professional registration preparation')
@Controller('university/professional-registration/cases')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityProfessionalRegistrationController {
  constructor(
    private readonly registration: UniversityProfessionalRegistrationService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @Roles(...TERTIARY_REGISTRATION_PREPARATION_ROLES)
  @ApiOperation({
    summary:
      'Create (or supersede) a preparation case under the exact regulator checklist (disabled: O-62-5)',
  })
  @ApiTertiaryMutationSuccess(
    InstitutionModelRegistrationCaseDto,
    'The preparation case (a retry returns the same case)',
    409,
    422,
  )
  createCase(
    @Req() req: RoleScopedRequest,
    @Headers('idempotency-key') key: string | undefined,
    @Body() dto: InstitutionModelRegistrationCaseCreateDto,
  ): Promise<InstitutionModelRegistrationCaseDto> {
    requireTertiaryIdempotencyKey(key);
    return this.registration.createCase(
      universityAuthorizationContext(req),
      dto,
    );
  }

  @Post(':id/evidence')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...TERTIARY_REGISTRATION_PREPARATION_ROLES)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({
    summary:
      'Bind (or correct) evidence for one checklist item; verification is derived on the server',
  })
  @ApiTertiaryMutationSuccess(
    InstitutionModelRegistrationBindingDto,
    'The evidence binding',
    409,
  )
  bindEvidence(
    @Req() req: RoleScopedRequest,
    @Headers('idempotency-key') key: string | undefined,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: InstitutionModelRegistrationEvidenceDto,
  ): Promise<InstitutionModelRegistrationBindingDto> {
    requireTertiaryIdempotencyKey(key);
    return this.registration.bindEvidence(
      universityAuthorizationContext(req),
      id,
      dto,
    );
  }

  @Get(':id/readiness')
  @Roles(...TERTIARY_REGISTRATION_PREPARATION_ROLES)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({
    summary:
      'Labelled preparation-readiness projection: "Preparation only - this is not a registration or a licence"',
  })
  @ApiTertiaryReadOk(InstitutionModelReadinessDto, 'Preparation readiness')
  readiness(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<InstitutionModelReadinessDto> {
    return this.registration.readiness(universityAuthorizationContext(req), id);
  }
}
