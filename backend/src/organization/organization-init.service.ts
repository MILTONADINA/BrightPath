import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { InitializeOrgDto, SetupType } from './dto/initialize-org.dto';
import { OrganizationOnboardingService } from './organization-onboarding.service';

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

    let initData: RpcResult | null = null;

    if (dto.setupType === SetupType.GROUP) {
      const result = await this.prisma.$queryRaw<RpcResult[]>`
        SELECT * FROM initialize_tenant_for_group_signup(
          ${userId}::uuid, ${dto.orgName}, ${countryCode}, ${currencyCode}, ${fullName}, ${userEmail}
        )
      `;
      initData = result[0];
    } else {
      try {
        this.logger.log(
          `Calling initialize_tenant_for_signup RPC with: ${JSON.stringify({ orgName: dto.orgName, countryCode, currencyCode, fullName, userEmail })}`,
        );
        const result = await this.prisma.$queryRaw<RpcResult[]>`
          SELECT * FROM initialize_tenant_for_signup(
            ${userId}::uuid, ${dto.orgName}, ${countryCode}, ${currencyCode}, 'secondary', ${fullName}, ${userEmail}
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

    await this.prisma.tenants.update({
      where: { id: tenantId },
      data: { slug: dto.slug, name: dto.orgName, country_code: countryCode },
    });

    const orgs = await this.prisma.organizations.findMany({
      where: { tenant_id: tenantId },
      take: 1,
    });

    if (orgs.length > 0) {
      const orgId = orgs[0].id;
      const existingSettings =
        (orgs[0].settings as Record<string, unknown>) || {};
      const newSettings = {
        ...existingSettings,
        curriculum: dto.curriculum,
        boarding_type: dto.boardingType,
        gender: dto.gender,
        capacity: dto.capacity,
      };

      await this.prisma.organizations.update({
        where: { id: orgId },
        data: {
          name: dto.orgName,
          address: dto.address,
          city: dto.city,
          postal_code: dto.postalCode,
          phone: dto.phone,
          email: dto.email,
          website: dto.website,
          principal_name: dto.principalName,
          established_year: dto.establishedYear,
          settings: newSettings as Prisma.InputJsonValue,
        },
      });
    }

    await this.prisma.profiles.upsert({
      where: { id: userId },
      create: {
        id: userId,
        tenant_id: tenantId,
        // Dual-write Q-3 transition. school_id is the legacy column
        // name; organization_id is the canonical going-forward column.
        school_id: schoolId,
        organization_id: schoolId,
        full_name: fullName,
        email: userEmail,
      },
      update: {
        tenant_id: tenantId,
        school_id: schoolId,
        organization_id: schoolId,
        full_name: fullName,
        email: userEmail,
      },
    });

    const role = dto.setupType === SetupType.GROUP ? 'owner' : 'school_admin';
    const userRole = await this.prisma.user_roles.findFirst({
      where: { user_id: userId, tenant_id: tenantId, role },
    });
    if (!userRole) {
      await this.prisma.user_roles.create({
        data: { user_id: userId, tenant_id: tenantId, role },
      });
    }

    if (dto.setupType === SetupType.GROUP) {
      const schoolCount = await this.prisma.organizations.count({
        where: { tenant_id: tenantId, type: 'secondary' },
      });
      if (schoolCount === 0) {
        await this.prisma.organizations.create({
          data: {
            tenant_id: tenantId,
            name: dto.orgName,
            type: 'secondary',
            is_active: true,
          },
        });
      }
    }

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
