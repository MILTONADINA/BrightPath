import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { InitializeOrgDto, SetupType } from './dto/initialize-org.dto';
import { OrganizationOnboardingService } from './organization-onboarding.service';
import { applyPostRpcConfiguration } from './organization-init.steps';
import { recordFoundingClassification } from './organization-institution-founding.helper';
import { resolveInitializationScope } from './organization-init-authz.guard';
import { lockAndAssertNotPlatformAccount } from '../auth/role-grants/platform-account-refusal.helper';

/**
 * The signup RPC's 8th argument (schools.level) is sent only when a validated
 * level was supplied, so an omitted level still resolves against the 7-arg
 * signature and the column stays null (fail closed).
 */
function levelArgument(dto: InitializeOrgDto): Prisma.Sql {
  return dto.institutionLevel === undefined
    ? Prisma.empty
    : Prisma.sql`, ${dto.institutionLevel}::text`;
}

type RpcResult = {
  tenant_id?: string;
  organization_id?: string;
  message?: string;
};

@Injectable()
export class OrganizationInitService {
  private readonly logger = new Logger(OrganizationInitService.name);

  constructor(
    private prisma: PrismaService,
    private onboardingService: OrganizationOnboardingService,
  ) {}

  async initializeOrganization(
    dto: InitializeOrgDto,
    userId: string,
    userEmail: string,
    fullName: string,
    impersonationSessionId?: string,
  ) {
    const countryPreset = await this.prisma.country_presets.findUnique({
      where: { id: dto.countryPresetId },
      select: { id: true, currency: true, timezone: true },
    });
    if (!countryPreset) throw new NotFoundException('Country preset not found');

    const countryCode = countryPreset.id;
    // Country presets are the canonical regional contract. A crafted client
    // must not initialize Kenya with NGN or silently retain the group RPC's
    // historical Africa/Nairobi default for another country.
    const currencyCode = countryPreset.currency;
    const timezone = countryPreset.timezone;

    // Fail-closed authorization. The route is @SkipRoles() so that genuine
    // first-time signup (no tenant, no roles) works, but a caller who ALREADY
    // belongs to a tenant must not be able to mint a new one, re-point his own
    // profile at it and self-grant school_admin. Throws ForbiddenException for
    // that case; returns the tenant to resume for a legitimate signup retry.
    // F-005 idempotency: resume an existing tenant rather than calling the RPC
    // again (which creates a second orphaned tenant) on a retry.
    let initData: RpcResult | null = null;
    const { resumeTenantId } = await resolveInitializationScope(
      this.prisma,
      userId,
      this.logger,
    );
    if (resumeTenantId) {
      const org = await this.prisma.organizations.findFirst({
        where: {
          tenant_id: resumeTenantId,
          parent_organization_id: null,
          ...(dto.setupType === SetupType.GROUP ? { type: 'group' } : {}),
        },
        select: { id: true },
      });
      if (!org) {
        throw new BadRequestException(
          'The existing tenant has no compatible root organization',
        );
      }
      initData = {
        tenant_id: resumeTenantId,
        organization_id: org.id,
        message: 'resumed',
      };
    }

    // INV-AUTHZ-356: check, sign-up function and configuration are ONE
    // transaction: nothing is issued in between and no tenant is half made.
    const { tenantId, organizationId } = await this.prisma.$transaction(
      async (tx) => {
        await lockAndAssertNotPlatformAccount(tx, userId);
        const created =
          initData ??
          (await this.createTenant(tx, dto, {
            userId,
            countryCode,
            currencyCode,
            fullName,
            userEmail,
          }));
        if (!created?.tenant_id || !created.organization_id) {
          throw new BadRequestException('Failed to initialize tenant');
        }
        const ids = {
          tenantId: created.tenant_id,
          organizationId: created.organization_id,
        };
        // F-005: idempotent, so a resumed signup repairs state.
        await applyPostRpcConfiguration(tx, {
          userId,
          ...ids,
          countryCode,
          currencyCode,
          timezone,
          fullName,
          userEmail,
          dto,
        });
        // Feature 62 IS-AC8: only the transaction that made a standalone school.
        if (!initData && dto.setupType !== SetupType.GROUP) {
          await recordFoundingClassification(tx, {
            ...ids,
            userId,
            schoolType: dto.schoolType ?? 'secondary',
          });
        }
        return ids;
      },
      { timeout: 15_000 }, // the lock wait and the sign-up share it
    );

    const metadata = {
      timezone,
      locale: dto.locale,
      country_preset_id: dto.countryPresetId,
      group_configuration:
        dto.setupType === SetupType.GROUP ? { type: 'group' } : undefined,
    };

    await this.onboardingService.updateOnboardingState(
      userId,
      { current_step: 1, completed_steps: ['0'], metadata },
      tenantId,
      impersonationSessionId,
    );

    return {
      success: true,
      tenant_id: tenantId,
      organization_id: organizationId,
    };
  }

  private async createTenant(
    tx: Prisma.TransactionClient,
    dto: InitializeOrgDto,
    founder: {
      userId: string;
      countryCode: string;
      currencyCode: string;
      fullName: string;
      userEmail: string;
    },
  ): Promise<RpcResult | undefined> {
    const { userId, countryCode, currencyCode, fullName, userEmail } = founder;
    if (dto.setupType === SetupType.GROUP) {
      const result = await tx.$queryRaw<RpcResult[]>`
        SELECT * FROM initialize_tenant_for_group_signup(
          ${userId}::uuid, ${dto.orgName}, ${countryCode}, ${currencyCode}, ${fullName}, ${userEmail}
        )
      `;
      return result[0];
    }
    try {
      this.logger.log('Calling initialize_tenant_for_signup RPC');
      const result = await tx.$queryRaw<RpcResult[]>`
        SELECT * FROM initialize_tenant_for_signup(
          ${userId}::uuid, ${dto.orgName}, ${countryCode}, ${currencyCode}, ${dto.schoolType ?? 'secondary'}, ${fullName}, ${userEmail}${levelArgument(dto)}
        )
      `;
      this.logger.log(
        `initialize_tenant_for_signup RPC completed (row=${result.length > 0 ? 'present' : 'missing'})`,
      );
      return result[0];
    } catch (rpcError) {
      this.logger.error(
        `initialize_tenant_for_signup RPC failed (${databaseErrorCode(rpcError)})`,
      );
      throw rpcError;
    }
  }
}

function databaseErrorCode(error: unknown): string {
  if (!error || typeof error !== 'object') return 'unknown';
  const code = (error as { code?: unknown }).code;
  if (typeof code === 'string' && code) return code;
  return error instanceof Error && error.name ? error.name : 'unknown';
}
