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
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
  ApiResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  AlumniEventCapabilityGuard,
  RequiresAlumniEventCapability,
} from './alumni-event-capability.guard';
import { alumniEventContext } from './alumni-event-model.helper';
import { AlumniEventModelService } from './alumni-event-model.service';
import {
  createRegistrationPolicy,
  validateEventLocation,
  versionRegistrationPolicy,
} from './alumni-event-setup.helper';
import {
  AlumniEventLocationValidateDto,
  AlumniEventPolicyCreateDto,
  AlumniEventPolicyVersionDto,
} from './dto/alumni-event-model.dto';
import { AlumniEventModelPolicyVersionResponseDto } from './dto/alumni-event-model-response.dto';
import { AlumniEventModelLocationRefResponseDto } from './dto/alumni-event-command-response.dto';

/** BPB-ALUMNI-EVENT-MODEL FR-002 and FR-005: locations and registration policies. */
@ApiTags('Alumni Events')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@Controller('alumni')
@UseGuards(SupabaseGuard, AlumniEventCapabilityGuard)
export class AlumniEventSetupController {
  constructor(private readonly model: AlumniEventModelService) {}

  @Post('registration-policies')
  @HttpCode(HttpStatus.CREATED)
  @RequiresAlumniEventCapability('alumni.event.policy.manage')
  @ApiOperation({
    summary:
      'Create a registration/capacity policy from school-supplied values',
  })
  @ApiUnprocessableEntityResponse({
    description: 'A policy value is missing or refused',
  })
  @ApiResponse({
    status: 201,
    type: AlumniEventModelPolicyVersionResponseDto,
    description: 'Created',
  })
  createPolicy(
    @Body() body: AlumniEventPolicyCreateDto,
    @Req() req: RoleScopedRequest,
  ) {
    return createRegistrationPolicy(
      this.model.deps,
      alumniEventContext(req),
      body,
    );
  }

  @Post('registration-policies/:id/versions')
  @HttpCode(HttpStatus.CREATED)
  @RequiresAlumniEventCapability('alumni.event.policy.manage')
  @ApiOperation({
    summary: 'Append a policy version (CAS on expected_version)',
  })
  @ApiCreatedResponse({ type: AlumniEventModelPolicyVersionResponseDto })
  versionPolicy(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniEventPolicyVersionDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniEventModelPolicyVersionResponseDto> {
    return versionRegistrationPolicy(
      this.model.deps,
      alumniEventContext(req),
      id,
      body,
    );
  }

  @Post('event-locations/validate')
  @HttpCode(HttpStatus.CREATED)
  @RequiresAlumniEventCapability('alumni.event.create')
  @ApiOperation({
    summary:
      'Validate a school venue into a location reference (external refused)',
  })
  @ApiUnprocessableEntityResponse({
    description: 'Location cannot be validated',
  })
  @ApiResponse({
    status: 201,
    type: AlumniEventModelLocationRefResponseDto,
    description: 'Created',
  })
  validateLocation(
    @Body() body: AlumniEventLocationValidateDto,
    @Req() req: RoleScopedRequest,
  ) {
    return validateEventLocation(
      this.model.deps,
      alumniEventContext(req),
      body,
    );
  }
}
