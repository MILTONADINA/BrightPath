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

    // F-005 idempotency: resume an existing tenant rather than calling the RPC
    // again (which creates a second orphaned tenant) on a retry.
    let initData: RpcResult | null = null;
    const existing = await this.prisma.user_roles.findFirst({
      where: { user_id: userId, role: { in: ['owner', 'school_admin'] } },
      select: { tenant_id: true },
    });
    if (existing?.tenant_id) {
      const org = await this.prisma.organizations.findFirst({
        where: { tenant_id: existing.tenant_id },
        select: { id: true },
      });
      initData = {
        tenant_id: existing.tenant_id,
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
        this.logger.log(
          `Calling initialize_tenant_for_signup RPC with: ${JSON.stringify({ orgName: dto.orgName, countryCode, currencyCode, fullName, userEmail })}`,
        );
        const result = await this.prisma.$queryRaw<RpcResult[]>`
          SELECT * FROM initialize_tenant_for_signup(
            ${userId}::uuid, ${dto.orgName}, ${countryCode}, ${currencyCode}, ${dto.schoolType ?? 'secondary'}, ${fullName}, ${userEmail}
          )
        `;
        this.logger.log(`RPC result: ${JSON.stringify(result)}`);
        initData = result[0];
      } catch (rpcError) {
        this.logger.error('RPC call failed:', rpcError);
        throw rpcError;
      }
    }

    if (!initData || !initData.tenant_id) {
      throw new BadRequestException(
        `Failed to initialize tenant: ${initData?.message || 'Unknown error'}`,
      );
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
