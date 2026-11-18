import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requestRoleScope, requestTenantId } from '../common/request-identity';
import {
  LMS_MATERIAL_AUTHOR_ROLES,
  LMS_MATERIAL_READ_ROLES,
} from './lms-access-roles';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';
import { LmsContentConfigService } from './lms-content-config.service';
import {
  LmsCapabilitiesResponseDto,
  LmsExternalResourceValidateDto,
  LmsExternalResourceValidationDto,
} from './dto/lms-content-config.dto';

/** Read-only LMS configuration (feature 66: capabilities and link validation). */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsContentConfigController {
  constructor(private readonly config: LmsContentConfigService) {}

  @Get('capabilities')
  @Roles(...LMS_MATERIAL_READ_ROLES)
  @ApiOperation({
    summary:
      'Which LMS operations the tenant release profile enables (read-only; never inferred from institution type)',
  })
  @ApiOkResponse({ type: LmsCapabilitiesResponseDto })
  async capabilities(
    @Req() req: AuthenticatedRequest,
  ): Promise<LmsCapabilitiesResponseDto> {
    return {
      capabilities: await this.config.capabilities(requestTenantId(req)),
    };
  }

  @Post('external-resources/validate')
  @HttpCode(HttpStatus.OK)
  @UseGuards(LmsCapabilityGuard)
  @RequireLmsCapability('materials')
  @Roles(...LMS_MATERIAL_AUTHOR_ROLES)
  @ApiOperation({
    summary:
      'Validate an external link against the approved destination registry (never fetches the URL)',
  })
  @ApiOkResponse({ type: LmsExternalResourceValidationDto })
  validateExternalResource(
    @Req() req: RoleScopedRequest,
    @Body() dto: LmsExternalResourceValidateDto,
  ): Promise<LmsExternalResourceValidationDto> {
    return this.config.validateExternal(
      requestTenantId(req),
      requestRoleScope(req),
      dto.external_url,
    );
  }
}
