import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OwnerNetworkService {
  constructor(private readonly prisma: PrismaService) {}

  async getNetworkStats(tenantId: string) {
    const [schools, students, staff] = await Promise.all([
      this.prisma.schools.count({ where: { tenant_id: tenantId } }),
      this.prisma.students.count({
        where: {
          tenant_id: tenantId,
          deleted_at: null,
          current_status: 'active',
        },
      }),
      // Count every currently-employed staff member, not just `permanent`.
      // The schema default is `probation`, and African schools run large
      // contract/temporary/on-leave cohorts — narrowing to a single
      // employment type understated network headcount. Exclude only staff
      // who have actually left (`terminated`).
      this.prisma.staff.count({
        where: {
          tenant_id: tenantId,
          deleted_at: null,
          employment_status: { not: 'terminated' },
        },
      }),
    ]);
    return {
      totalSchools: schools,
      totalStudents: students,
      totalStaff: staff,
    };
  }

  async getNetworkSubscription(tenantId: string) {
    return this.prisma.tenant_subscription.findFirst({
      where: { tenant_id: tenantId, status: 'active' },
      include: { plan_catalog: { select: { name: true, display_name: true } } },
    });
  }

  async getInstitutions(tenantId: string) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    // Institutions are child tenants the owner created. They are linked back
    // to the owner's tenant via `settings.parent_tenant_id` (see
    // createInstitution). Querying on that link is what makes a just-created
    // institution discoverable in this list.
    return this.prisma.tenants.findMany({
      where: {
        id: { not: tenantId },
        settings: {
          path: ['parent_tenant_id'],
          equals: tenantId,
        },
      },
      include: { schools: true },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async createInstitution(
    data: {
      name: string;
      slug?: string;
      admin_email: string;
      admin_name: string;
      plan_id?: string;
    },
    parentTenantId: string,
  ) {
    if (!parentTenantId)
      throw new ForbiddenException('Tenant context required');

    // Provision the institution and its initial state atomically: the child
    // tenant (linked to the owner so getInstitutions() can find it), its
    // pending administrator contact, and — when a plan was chosen — the
    // subscription row. A failure on any step rolls the whole thing back so we
    // never leave an orphaned/half-provisioned tenant behind.
    // `tenants.slug` is unique platform-wide. feature-36 FR-024: the unique
    // constraint decides a collision (no find-then-insert race); a duplicate
    // surfaces as a clean 409 instead of an opaque Prisma P2002 (raw 500).
    const slug = data.slug ?? data.name.toLowerCase().replace(/\s+/g, '-');

    return this.prisma
      .$transaction(async (tx) => {
        const tenant = await tx.tenants.create({
          data: {
            name: data.name,
            slug,
            type: 'k12',
            country_code: 'KE',
            status: 'active',
            // settings is the migration-free linkage store: parent_tenant_id
            // makes this a discoverable child of the owner's tenant, and
            // pending_admin carries the administrator the owner must onboard.
            settings: {
              parent_tenant_id: parentTenantId,
              pending_admin: {
                email: data.admin_email,
                name: data.admin_name,
              },
            },
          },
        });

        if (data.plan_id) {
          // Validate the plan exists inside the same transaction so a stale or
          // bogus plan_id from the client surfaces as a clean 404 instead of a
          // raw FK-violation 500 from tenant_subscription's plan_catalog FK.
          const plan = await tx.plan_catalog.findUnique({
            where: { id: data.plan_id },
          });
          // Retired/null-state catalog entries are excluded from the canonical
          // active-plan picker and must not be provisioned through a stale UUID.
          if (!plan || plan.is_active !== true)
            throw new NotFoundException('Plan not found');
          const isPaidPlan = plan.monthly_price_cents > 0;
          // Choosing a paid plan is not proof of payment or a parent group-plan
          // allocation. Keep it non-access-granting until the verified billing
          // or platform-admin path activates it and starts its billing period.
          // Zero-cost plans can start immediately without creating free paid
          // access; they still need a period for the active→past_due lifecycle.
          const periodStart = new Date();
          const periodEnd = new Date(periodStart);
          periodEnd.setMonth(periodEnd.getMonth() + 1);
          await tx.tenant_subscription.create({
            data: {
              tenant_id: tenant.id,
              plan_id: data.plan_id,
              status: isPaidPlan ? 'pending' : 'active',
              ...(!isPaidPlan && {
                current_period_start: periodStart,
                current_period_end: periodEnd,
              }),
            },
          });
        }

        return tenant;
      })
      .catch((err: unknown) => {
        if ((err as { code?: unknown } | null)?.code === 'P2002')
          throw new ConflictException(
            'An institution with this name already exists',
          );
        throw err;
      });
  }
}
