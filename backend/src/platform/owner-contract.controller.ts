import {
  Controller,
  ForbiddenException,
  Get,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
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

const FEATURE_PAGE = 100;

export class OwnerContractQueryDto {
  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  features_after?: string;
}

class SchoolContractDto {
  @ApiProperty() school!: string;
  @ApiProperty({ type: [String], maxItems: 100 }) features!: string[];
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Send as features_after for the rest',
  })
  features_next!: string | null;
  @ApiProperty() plan_code!: string;
  @ApiProperty() status!: string;
  @ApiProperty({ format: 'date-time' }) started_at!: string;
  @ApiProperty({ format: 'date-time' }) expires_at!: string;
  @ApiProperty() in_force!: boolean;
}

class OwnerContractDto {
  @ApiProperty({ type: SchoolContractDto, nullable: true })
  contract!: SchoolContractDto | null;
  /** INV-VERIFY-202: the switch names page by key, over live rows. */
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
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
  async read(
    @Req() request: Request,
    @Query() query: OwnerContractQueryDto,
  ): Promise<OwnerContractDto> {
    const after = query.features_after ?? null;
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
          AND (${after}::text IS NULL OR key COLLATE "C" > ${after}::text)
          ORDER BY key COLLATE "C" LIMIT ${FEATURE_PAGE + 1}::integer) AS features,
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
    if (!contract) return { contract: null, pagination: 'LIVE_KEYSET' };
    const more = contract.features.length > FEATURE_PAGE;
    const features = contract.features.slice(0, FEATURE_PAGE);
    return {
      pagination: 'LIVE_KEYSET',
      contract: {
        ...contract,
        features,
        features_next: more ? features[FEATURE_PAGE - 1] : null,
      },
    };
  }
}
