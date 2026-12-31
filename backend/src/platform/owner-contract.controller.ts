import {
  Controller,
  ForbiddenException,
  Get,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiProperty,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { AuthoritySourceResolver } from '../auth/role-grants/authority-source.resolver';
import { SupabaseGuard } from '../auth/supabase.guard';
import { elevationRequired } from '../auth/web-ceremonies/ceremony-errors.helper';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import {
  requestGrantPrincipalId,
  requestTenantId,
} from '../common/request-identity';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PrismaService } from '../prisma/prisma.service';

class SchoolContractDto {
  @ApiProperty() school!: string;
  @ApiProperty({ type: [String] }) features!: string[];
  @ApiProperty() plan_code!: string;
  @ApiProperty() status!: string;
  @ApiProperty({ format: 'date-time' }) started_at!: string;
  @ApiProperty({ format: 'date-time' }) expires_at!: string;
  @ApiProperty() in_force!: boolean;
}

class OwnerContractDto {
  @ApiProperty({ type: SchoolContractDto, nullable: true })
  contract!: SchoolContractDto | null;
}

@ApiTags('Entitlements')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'Current tenant owner and lifecycle verification required',
})
@Controller('owner/billing')
@UseGuards(SupabaseGuard)
export class OwnerContractController {
  constructor(
    private readonly authority: AuthoritySourceResolver,
    private readonly prisma: PrismaService,
  ) {}

  @Get('contract')
  @SkipSubscription() // The verified owner must also be able to see an ended or absent contract.
  @ApiOperation({
    summary:
      'Current or most recent contracted school plan of the acting owner’s tenant',
  })
  @ProjectedResponse(OwnerContractDto)
  async read(@Req() request: Request): Promise<OwnerContractDto> {
    const personId = requestGrantPrincipalId(request);
    const tenantId = requestTenantId(request);
    const decision = await this.authority.decide({
      personId,
      tenantId,
      request,
      capability: 'tenant.lifecycle.read',
    });
    if (!decision.granted) {
      if (decision.reason === 'STEP_UP_REQUIRED') throw elevationRequired();
      throw new ForbiddenException(
        'Only the current tenant owner can view the contract.',
      );
    }

    // J108 binds one school at issuance. Read the exact accepted offer version,
    // never a legacy plan definition or the mutable subscription catalogue.
    const [contract] = await this.prisma.$queryRaw<SchoolContractDto[]>`
      SELECT s.name AS school, o.plan_code, i.status,
        ARRAY(SELECT key FROM jsonb_each(o.entitlements) WHERE value = 'true'::jsonb
          AND key ~ '^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$' ORDER BY key LIMIT 100) AS features,
        to_jsonb(i.started_at) AS started_at, to_jsonb(i.expires_at) AS expires_at,
        (i.started_at <= now() AND now() < i.expires_at) AS in_force
      FROM public.plan_instances i
      JOIN public.schools s ON s.tenant_id = i.tenant_id AND s.id = i.school_id AND s.archived_at IS NULL
      JOIN public.tenant_subscription_terms t ON t.tenant_id = i.tenant_id AND t.id = i.activation_terms_id
      JOIN public.commercial_offers o ON o.tenant_id = t.tenant_id AND o.id = t.offer_id AND o.version = t.offer_version
      JOIN public.platform_school_offers l ON l.tenant_id = i.tenant_id AND l.school_id = i.school_id
        AND l.offer_id = o.id AND l.price_list_version_id = i.price_list_version_id
      WHERE i.tenant_id = ${tenantId}::uuid AND i.subscription_id IS NOT NULL
      ORDER BY in_force DESC, i.started_at DESC, i.id DESC LIMIT 1`;
    return { contract: contract ?? null };
  }
}
