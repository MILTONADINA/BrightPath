import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { rolesForTertiaryCapability } from '../common/capabilities/tertiary-admission-progression.capabilities';
import { tertiaryActor } from './tertiary-scope.helper';
import { TERTIARY_STAFF_THROTTLE } from './tertiary-throttle';
import {
  TertiaryIssueCertificateDto,
  TertiaryRevokeCertificateDto,
} from './dto/tertiary-graduation.dto';
import { TertiaryCertificateRevocationService } from './tertiary-certificate-revocation.service';
import { TertiaryCertificateService } from './tertiary-certificate.service';
import {
  TertiaryCertificateRevocationView,
  TertiaryCertificateView,
} from './dto/tertiary-graduation-response.dto';

/** Certificate issue and revocation (issuer authority, separate from ceremony and registrar). */
@ApiTags('Tertiary')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tertiary')
@UseGuards(SupabaseGuard, RolesGuard)
export class TertiaryCertificateController {
  constructor(
    private readonly certificates: TertiaryCertificateService,
    private readonly revocations: TertiaryCertificateRevocationService,
  ) {}

  @Post('certificates')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...rolesForTertiaryCapability('tertiary.certificate.issue'))
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({
    summary:
      'Issue content-addressed signed certificate bytes from the authoritative award',
  })
  @ApiCreatedResponse({
    type: TertiaryCertificateView,
    description: 'Certificate issued; a retry returns the original bytes',
  })
  issue(
    @Req() req: RoleScopedRequest,
    @Body() dto: TertiaryIssueCertificateDto,
  ) {
    return this.certificates.issue(tertiaryActor(req), dto);
  }

  @Post('certificates/:id/revocation')
  @HttpCode(HttpStatus.OK)
  @Roles(...rolesForTertiaryCapability('tertiary.certificate.issue'))
  @Throttle(TERTIARY_STAFF_THROTTLE)
  @ApiOperation({ summary: 'Revoke a certificate (append-only lineage)' })
  @ApiOkResponse({
    type: TertiaryCertificateRevocationView,
    description: 'Certificate revoked (or already revoked)',
  })
  revoke(
    @Req() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TertiaryRevokeCertificateDto,
  ) {
    return this.revocations.revoke(tertiaryActor(req), id, dto);
  }
}
