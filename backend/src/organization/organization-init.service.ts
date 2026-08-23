import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { InitializeOrgDto, SetupType } from './dto/initialize-org.dto';
import { OrganizationOnboardingService } from './organization-onboarding.service';
import { applyPostRpcConfiguration } from './organization-init.steps';
import { resolveInitializationScope } from './organization-init-authz.guard';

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
  ) {
    const countryPreset = await this.prisma.country_presets.findUnique({
      where: { id: dto.countryPresetId },
      select: { id: true, currency: true },
    });
    if (!countryPreset) throw new NotFoundException('Country preset not found');

    const countryCode = countryPreset.id;
    const currencyCode = dto.currency || countryPreset.currency || 'KES';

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
        where: { tenant_id: resumeTenantId },
        select: { id: true },
      });
      initData = {
        tenant_id: resumeTenantId,
        organization_id: org?.id ?? undefined,
        message: 'resumed',
      };
    }

    if (!initData && dto.setupType === SetupType.GROUP) {
      const result = await this.prisma.$queryRaw<RpcResult[]>`
        SELECT * FROM initialize_tenant_for_group_signup(
          ${userId}::uuid, ${dto.orgName}, ${countryCode}, ${currencyCode}, ${fullName}, ${userEmail}
        )
      `;
      initData = result[0];
    } else if (!initData) {
      try {
        this.logger.log('Calling initialize_tenant_for_signup RPC');
        const result = await this.prisma.$queryRaw<RpcResult[]>`
          SELECT * FROM initialize_tenant_for_signup(
            ${userId}::uuid, ${dto.orgName}, ${countryCode}, ${currencyCode}, ${dto.schoolType ?? 'secondary'}, ${fullName}, ${userEmail}
          )
        `;
        this.logger.log(
          `initialize_tenant_for_signup RPC completed (row=${result.length > 0 ? 'present' : 'missing'})`,
        );
        initData = result[0];
      } catch (rpcError) {
        this.logger.error(
          `initialize_tenant_for_signup RPC failed (${databaseErrorCode(rpcError)})`,
        );
        throw rpcError;
      }
    }

    if (!initData || !initData.tenant_id) {
      throw new BadRequestException('Failed to initialize tenant');
    }

    const tenantId = initData.tenant_id;
    const schoolId = initData.organization_id || null;

    // F-005: ALL post-RPC writes run in ONE transaction so a mid-way failure
    // cannot leave a tenant half-configured. The body is idempotent, so a
    // resumed signup repairs state rather than duplicating it.
    await this.prisma.$transaction((tx) =>
      applyPostRpcConfiguration(tx, {
        userId,
        tenantId,
        schoolId,
        countryCode,
        fullName,
        userEmail,
        dto,
      }),
    );

    const metadata = {
      timezone: dto.timezone,
      locale: dto.locale,
      country_preset_id: dto.countryPresetId,
      group_configuration:
        dto.setupType === SetupType.GROUP ? { type: 'group' } : undefined,
    };

    await this.onboardingService.updateOnboardingState(
      userId,
      { current_step: 1, completed_steps: ['0'], metadata },
      tenantId,
    );

    return { success: true, tenant_id: tenantId };
  }
}

function databaseErrorCode(error: unknown): string {
  if (!error || typeof error !== 'object') return 'unknown';
  const code = (error as { code?: unknown }).code;
  if (typeof code === 'string' && code) return code;
  return error instanceof Error && error.name ? error.name : 'unknown';
}
