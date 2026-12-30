import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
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
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  AnalyticsCapabilityGuard,
  CapabilityScopedRequest,
  RequiresCapability,
} from './analytics-capability.guard';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { capabilityAccessContext } from './analytics-capability-context.helper';
import { CreateRecognitionDefinitionDto } from './dto/recognition.dto';
import { findActivationFlags } from './recognition-definition.helper';
import { RecognitionDefinitionsService } from './recognition-definitions.service';
import { RecognitionDefinitionCreatedView } from './dto/recognition-response.dto';

/**
 * The one school a definition is written to. A caller with tenant-wide
 * authority or with several school rows has no single leaf, so the request is
 * refused rather than guessing a school.
 */
function leafOrganizationId(scope: ActorOrganizationScope): string {
  if (scope.tenantWide || scope.organizationIds.length !== 1) {
    throw new ForbiddenException({
      code: 'RECOGNITION.DEFINITION.LEAF_REQUIRED',
    });
  }
  return scope.organizationIds[0];
}

/**
 * FR-008 / FR-011: creates an UNAPPROVED recognition definition. The tenant and
 * school come from the caller's role rows, never the body; the DTO refuses any
 * client-supplied scope, approver or activation flag.
 */
@ApiTags('Recognition')
@ApiBearerAuth('supabase-jwt')
@Controller('recognition')
@UseGuards(SupabaseGuard, AnalyticsCapabilityGuard)
export class RecognitionDefinitionsController {
  constructor(private readonly definitions: RecognitionDefinitionsService) {}

  @Post('definitions')
  @HttpCode(HttpStatus.CREATED)
  @RequiresCapability('recognition.definition.author')
  @ApiOperation({
    summary: 'Create an unapproved recognition definition in the caller school',
  })
  @ApiResponse({
    status: 201,
    type: RecognitionDefinitionCreatedView,
    description: 'Unapproved definition created',
  })
  @ApiResponse({
    status: 403,
    description: 'Caller has no single school leaf for the definition',
  })
  @ApiResponse({ status: 409, description: 'Definition code already in use' })
  @ApiResponse({
    status: 400,
    description: 'Activation flags (for example is_public) are refused',
  })
  async createDefinition(
    @Body() dto: CreateRecognitionDefinitionDto,
    @Req() req: CapabilityScopedRequest,
  ) {
    // FR-008: a publication flag in the raw body never activates a definition.
    const raw: unknown = req.body;
    const body: Record<string, unknown> =
      typeof raw === 'object' && raw !== null
        ? (raw as Record<string, unknown>)
        : {};
    if (findActivationFlags(body).length > 0) {
      throw new BadRequestException({
        code: 'RECOGNITION.DEFINITION.ACTIVATION_FLAG_FORBIDDEN',
      });
    }
    const context = capabilityAccessContext(req);
    const organizationId = leafOrganizationId(context.organizationScope);
    return this.definitions.createDefinition(
      { tenantId: context.tenantId, organizationId },
      context.userId,
      { ...dto, effectiveTo: dto.effectiveTo ?? null },
    );
  }
}
