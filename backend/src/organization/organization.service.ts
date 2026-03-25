import { Injectable, NotFoundException, Logger, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { UpdateOnboardingStateDto } from './dto/update-onboarding-state.dto';
import { InitializeOrgDto, SetupType } from './dto/initialize-org.dto';

export interface OrgSchool {
  id: string;
  name: string;
  student_count: number;
  staff_count: number;
  status: string;
}

export interface OrgMetrics {
  totalSchools: number;
  totalStudents: number;
  totalStaff: number;
  activeSchools: number;
  schools: OrgSchool[];
}

export interface TenantOnboarding {
  tenant_id: string;
  tenant_name: string;
  created_at: string;
  completion_percent: number;
  status: 'complete' | 'in_progress' | 'stalled';
  last_activity_at: string;
}

@Injectable()
export class OrganizationService {
  private readonly logger = new Logger(OrganizationService.name);

  constructor(private prisma: PrismaService) {}

  async getOrgMetrics(tenantId: string): Promise<OrgMetrics> {
    // Get all schools in the organization
    const schools = await this.prisma.schools.findMany({
      where: { tenant_id: tenantId },
      select: { id: true, name: true },
      take: 100,
    });

    // Get student and staff counts
    const [studentCount, staffCount] = await Promise.all([
      this.prisma.students.count({
        where: { tenant_id: tenantId, current_status: 'active' },
      }),
      this.prisma.staff.count({
        where: { tenant_id: tenantId },
      }),
    ]);

    // Map schools with counts (simplified - counts across tenant, not per school)
    const schoolList: OrgSchool[] = schools.map((s) => ({
      id: s.id,
      name: s.name,
      status: 'active',
      student_count: 0, // Would need per-school query for accurate count
      staff_count: 0,
    }));

    return {
      totalSchools: schoolList.length,
      totalStudents: studentCount,
      totalStaff: staffCount,
      activeSchools: schoolList.length,
      schools: schoolList,
    };
  }

  async getTenantOnboardingStatus(): Promise<TenantOnboarding[]> {
    const tenants = await this.prisma.tenants.findMany({
      select: { id: true, name: true, created_at: true },
      orderBy: { created_at: 'desc' },
      take: 50,
    });

    return tenants.map((t) => ({
      tenant_id: t.id,
      tenant_name: t.name,
      created_at: t.created_at?.toISOString() || new Date().toISOString(),
      completion_percent: 100, // Would need actual onboarding tracking
      status: 'complete' as const,
      last_activity_at: t.created_at?.toISOString() || new Date().toISOString(),
    }));
  }

  async getUserOnboardingState(userId: string, persona = 'school_admin') {
    this.logger.log(
      `getUserOnboardingState called for: ${JSON.stringify({ userId, persona })}`,
    );

    const state = await this.prisma.onboarding_state.findFirst({
      where: { user_id: userId, persona },
      select: {
        id: true,
        user_id: true,
        tenant_id: true,
        persona: true,
        current_step: true,
        total_steps: true,
        completed_steps: true,
        skipped_steps: true,
        metadata: true,
        started_at: true,
        completed_at: true,
        last_updated_at: true,
      },
    });

    this.logger.log(
      `onboarding_state query result: ${state?.id ?? 'NO RECORD FOUND'}`,
    );

    // Check profile for fallback scenarios
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { onboarding_complete: true, tenant_id: true },
    });

    this.logger.log(
      `Profile check: ${JSON.stringify({
        profileFound: !!profile,
        onboarding_complete: profile?.onboarding_complete,
        tenant_id: profile?.tenant_id,
        stateExists: !!state,
        stateCompletedAt: state?.completed_at,
      })}`,
    );

    // Fallback 1: No onboarding_state record exists, but profile has tenant_id
    // This is for users who completed onboarding before the state tracking was added
    if (!state && (profile?.onboarding_complete || profile?.tenant_id)) {
      this.logger.log(
        'Fallback 1: No state record, but profile has tenant_id - returning synthetic completed state',
      );
      return this.createSyntheticCompletedState(
        userId,
        profile.tenant_id,
        persona,
      );
    }

    // Fallback 2: onboarding_state record exists but is incomplete (no completed_at),
    // AND profile has tenant_id - this means user is already onboarded but state wasn't updated
    if (state && !state.completed_at && profile?.tenant_id) {
      this.logger.log(
        'Fallback 2: State exists but incomplete, profile has tenant_id - returning synthetic completed state',
      );
      return this.createSyntheticCompletedState(
        userId,
        profile.tenant_id,
        persona,
      );
    }

    return state;
  }

  /**
   * Create a synthetic completed onboarding state for users who already have tenant_id
   */
  private createSyntheticCompletedState(
    userId: string,
    tenantId: string | null,
    persona: string,
  ) {
    return {
      id: `synthetic-${userId}`,
      user_id: userId,
      tenant_id: tenantId,
      persona,
      current_step: 11, // All steps done
      total_steps: 11,
      completed_steps: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
      skipped_steps: [],
      metadata: {},
      started_at: new Date().toISOString(),
      completed_at: new Date().toISOString(), // Mark as completed
      last_updated_at: new Date().toISOString(),
    };
  }

  /**
   * Get or create onboarding state for a user
   */
  async getOrCreateOnboardingState(
    userId: string,
    tenantId?: string,
    persona = 'school_admin',
  ) {
    let state = await this.prisma.onboarding_state.findFirst({
      where: { user_id: userId, persona },
    });

    if (!state) {
      state = await this.prisma.onboarding_state.create({
        data: {
          user_id: userId,
          tenant_id: tenantId,
          persona,
          current_step: 1,
          total_steps: 11,
          completed_steps: [],
          skipped_steps: [],
          metadata: {},
        },
      });
    }

    return state;
  }

  /**
   * Update onboarding state for a user
   */
  async updateOnboardingState(
    userId: string,
    data: UpdateOnboardingStateDto,
    tenantId?: string,
  ) {
    const persona = data.persona || 'school_admin';

    // Get or create the onboarding state
    let state = await this.prisma.onboarding_state.findFirst({
      where: { user_id: userId, persona },
    });

    if (!state) {
      // Create new state if doesn't exist
      state = await this.prisma.onboarding_state.create({
        data: {
          user_id: userId,
          tenant_id: tenantId,
          persona,
          current_step: data.current_step || 1,
          total_steps: 11,
          completed_steps: data.completed_steps || [],
          skipped_steps: data.skipped_steps || [],
          metadata: (data.metadata as Prisma.InputJsonValue) || {},
        },
      });
      return state;
    }

    // Update existing state
    const updateData: Prisma.onboarding_stateUpdateInput = {
      last_updated_at: new Date(),
    };

    if (data.current_step !== undefined) {
      updateData.current_step = data.current_step;
    }

    if (data.completed_steps !== undefined) {
      updateData.completed_steps = data.completed_steps;
    }

    if (data.skipped_steps !== undefined) {
      updateData.skipped_steps = data.skipped_steps as Prisma.InputJsonValue;
    }

    if (data.metadata !== undefined) {
      // Merge with existing metadata
      const existingMetadata =
        (state.metadata as Record<string, unknown>) || {};
      updateData.metadata = {
        ...existingMetadata,
        ...data.metadata,
      } as Prisma.InputJsonValue;
    }

    return this.prisma.onboarding_state.update({
      where: { id: state.id },
      data: updateData,
    });
  }

  /**
   * Mark onboarding as complete
   */
  async completeOnboarding(userId: string, persona = 'school_admin') {
    const state = await this.prisma.onboarding_state.findFirst({
      where: { user_id: userId, persona },
    });

    if (!state) {
      throw new NotFoundException('Onboarding state not found');
    }

    await this.prisma.$transaction([
      this.prisma.onboarding_state.update({
        where: { id: state.id },
        data: {
          completed_at: new Date(),
          last_updated_at: new Date(),
        },
      }),
      this.prisma.profiles.update({
        where: { id: userId },
        data: { onboarding_complete: true },
      }),
    ]);

    return { success: true };
  }

  /**
   * Track onboarding event securely through backend
   */
  async trackOnboardingEvent(
    userId: string,
    eventType: string,
    stepName: string,
    metadata: Record<string, unknown>,
  ) {
    // track_onboarding_event(p_event_type, p_step_name, p_metadata)
    // Note: the original RPC might look at auth.uid(), but since we are executing via Prisma/db,
    // we should make sure we're using Prisma's connection context or just insert into onboarding_events table if applicable.
    // If the DB RPC relies on auth.uid(), we can just insert directly into the underlying table or use the RPC.

    // Check if onboarding_events table exists or call the RPC directly.
    // Assuming the RPC track_onboarding_event exists from Supabase setup:
    try {
      await this.prisma.$executeRaw`
        SELECT track_onboarding_event(
          ${eventType}::text, 
          ${stepName}::text, 
          ${metadata}::jsonb
        )
      `;
      return { success: true };
    } catch (error) {
      this.logger.error('Failed to track onboarding event:', error);
      // Fallback gracefully instead of failing the user flow
      return { success: false, error: 'Tracking failed' };
    }
  }

  /**
   * Initialize organization (Tenant, Profile, Roles, State)
   */
  async initializeOrganization(
    dto: InitializeOrgDto,
    userId: string,
    userEmail: string,
    fullName: string,
  ) {
    // 1. Get Country Code
    const countryPreset = await this.prisma.country_presets.findUnique({
      where: { id: dto.countryPresetId },
      select: { id: true, currency: true },
    });

    if (!countryPreset) {
      throw new NotFoundException('Country preset not found');
    }

    const countryCode = countryPreset.id;
    // Use submitted currency or preset default
    const currencyJson = countryPreset.currency as unknown as {
      code: string;
    } | null;
    const currencyCode = dto.currency || currencyJson?.code || 'KES';

    let initData: {
      tenant_id?: string;
      organization_id?: string;
      message?: string;
    } | null = null;

    // 2. Call RPC to create Tenant & Base Roles
    if (dto.setupType === SetupType.GROUP) {
      // Group Signup
      const result = await this.prisma.$queryRaw<
        { tenant_id?: string; organization_id?: string; message?: string }[]
      >`
        SELECT * FROM initialize_tenant_for_group_signup(
          ${userId}::uuid,
          ${dto.orgName},
          ${countryCode},
          ${currencyCode},
          ${fullName},
          ${userEmail}
        )
      `;
      initData = result[0] as {
        tenant_id?: string;
        organization_id?: string;
        message?: string;
      };
    } else {
      // Standalone Signup
      try {
        this.logger.log(
          `Calling initialize_tenant_for_signup RPC with: ${JSON.stringify({
            orgName: dto.orgName,
            countryCode,
            currencyCode,
            fullName,
            userEmail,
          })}`,
        );

        const result = await this.prisma.$queryRaw<
          { tenant_id?: string; organization_id?: string; message?: string }[]
        >`
          SELECT * FROM initialize_tenant_for_signup(
            ${userId}::uuid,
            ${dto.orgName},
            ${countryCode},
            ${currencyCode},
            'secondary',
            ${fullName},
            ${userEmail}
          )
        `;

        this.logger.log(`RPC result: ${JSON.stringify(result)}`);
        initData = result[0] as {
          tenant_id?: string;
          organization_id?: string;
          message?: string;
        };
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
    const schoolId = initData.organization_id || null; // For standalone, org_id is school_id

    // 3. Update Tenant Slug & Details
    await this.prisma.tenants.update({
      where: { id: tenantId },
      data: {
        slug: dto.slug,
        name: dto.orgName,
        country_code: countryCode,
      },
    });

    // 4. Update Organization Details
    // Find the default org created by RPC
    const orgs = await this.prisma.organizations.findMany({
      where: { tenant_id: tenantId },
      take: 1,
    });

    if (orgs.length > 0) {
      const orgId = orgs[0].id;
      // Merge settings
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

    // 5. Update Profile (Link to Tenant)
    await this.prisma.profiles.upsert({
      where: { id: userId },
      create: {
        id: userId,
        tenant_id: tenantId,
        school_id: schoolId,
        full_name: fullName,
        email: userEmail,
      },
      update: {
        tenant_id: tenantId,
        school_id: schoolId,
        full_name: fullName,
        email: userEmail,
      },
    });

    // 6. Ensure Base Role (School Admin or Owner)
    const role = dto.setupType === SetupType.GROUP ? 'owner' : 'school_admin';
    // Logic existing in RPC puts role?
    // RPC usually adds user as admin.
    // Check if role exists, if not add.
    // For safety, we can upsert.
    const userRole = await this.prisma.user_roles.findFirst({
      where: { user_id: userId, tenant_id: tenantId, role },
    });
    if (!userRole) {
      await this.prisma.user_roles.create({
        data: {
          user_id: userId,
          tenant_id: tenantId,
          role,
        },
      });
    }

    // 7. Initialize Group School if needed (Group Signup)
    if (dto.setupType === SetupType.GROUP) {
      // Auto-create first school for group
      // Check if school exists?
      const schoolCount = await this.prisma.organizations.count({
        where: { tenant_id: tenantId, type: 'secondary' },
      });
      if (schoolCount === 0) {
        await this.prisma.organizations.create({
          data: {
            tenant_id: tenantId,
            name: dto.orgName, // Use Org Name as first school name
            type: 'secondary',
            is_active: true,
          },
        });
      }
    }

    // 8. Update Onboarding State
    const metadata = {
      timezone: dto.timezone,
      locale: dto.locale,
      country_preset_id: dto.countryPresetId,
      group_configuration:
        dto.setupType === SetupType.GROUP ? { type: 'group' } : undefined,
    };

    await this.updateOnboardingState(
      userId,
      {
        current_step: 1, // Advance to next step
        completed_steps: ['0'],
        metadata,
      },
      tenantId,
    );

    return { success: true, tenant_id: tenantId };
  }

  /**
   * Get organization by ID
   */
  async getOrganizationById(tenantId: string) {
    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        created_at: true,
        subscription_tier: true,
        features: true,
      },
    });

    if (!tenant) {
      return null;
    }

    return tenant;
  }
}
