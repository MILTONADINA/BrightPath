import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PrincipalTransferRequestDto } from './dto/principal-transfer-request.dto';
import { OverageInvoiceDto } from './dto/overage-invoice.dto';
import { GenerateInvoiceDto } from './dto/generate-invoice.dto';
import { runGenerateInvoice, listPlanInstances } from './owner-invoice.helper';

/**
 * Owner-level billing / principal-transfer / live-usage reads and writes.
 * Split out of OwnerSchoolsService to keep both services under the 200-line
 * god-file limit. Every method derives tenant scope from the caller (passed in
 * from the JWT by the controller) — never from request bodies.
 */
@Injectable()
export class OwnerBillingService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Staff who can take over a school as principal: principal-designated,
   * non-deleted staff in the same organization as the target school. The
   * school must belong to the caller's tenant (cross-tenant lookups 404).
   */
  async getEligiblePrincipals(schoolId: string, tenantId: string) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const school = await this.prisma.schools.findFirst({
      where: { id: schoolId, tenant_id: tenantId },
      select: { id: true, organization_id: true },
    });
    if (!school) throw new NotFoundException('School not found');

    const staff = await this.prisma.staff.findMany({
      where: {
        organization_id: school.organization_id ?? undefined,
        tenant_id: tenantId,
        designation: { contains: 'principal', mode: 'insensitive' },
        deleted_at: null,
      },
      include: { profiles: { select: { full_name: true, email: true } } },
      take: 100,
    });

    return staff.map((s) => ({
      id: s.user_id,
      full_name: s.profiles?.full_name ?? '',
      email: s.profiles?.email ?? '',
    }));
  }

  /**
   * Create a pending principal-transfer request for a school in the caller's
   * tenant. tenant_id is forced from the JWT; the new/current principals must
   * resolve to staff in the same tenant.
   */
  async createPrincipalTransferRequest(
    dto: PrincipalTransferRequestDto,
    tenantId: string,
  ) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');

    const school = await this.prisma.schools.findFirst({
      where: { id: dto.schoolId, tenant_id: tenantId },
      select: { id: true, principal_id: true },
    });
    if (!school) throw new NotFoundException('School not found');

    // Resolve the FROM principal: explicit body value, else the school's
    // current principal_id (a profiles id) mapped back to its user_id.
    let fromPrincipalId = dto.currentPrincipalId ?? null;
    if (!fromPrincipalId && school.principal_id) {
      const current = await this.prisma.staff.findFirst({
        where: {
          profile_id: school.principal_id,
          tenant_id: tenantId,
          deleted_at: null,
        },
        select: { user_id: true },
      });
      fromPrincipalId = current?.user_id ?? null;
    }
    if (!fromPrincipalId) {
      throw new BadRequestException(
        'No current principal to transfer from; assign one first.',
      );
    }

    return this.prisma.principal_transfer_requests.create({
      data: {
        tenant_id: tenantId,
        from_principal_id: fromPrincipalId,
        to_principal_id: dto.requestedPrincipalId,
        reason: dto.reason ?? 'Owner-initiated transfer',
        effective_date: dto.effectiveDate
          ? new Date(dto.effectiveDate)
          : new Date(),
        status: 'pending',
      },
    });
  }

  /**
   * Live usage metrics for the caller's tenant. Derived from current row counts
   * (no historical snapshot table exists). Storage is reported as 0 until a
   * storage-accounting table is introduced.
   */
  async getUsageMetrics(tenantId: string) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const [studentsCount, staffCount] = await Promise.all([
      this.prisma.students.count({
        where: {
          tenant_id: tenantId,
          deleted_at: null,
          current_status: 'active',
        },
      }),
      this.prisma.staff.count({
        where: { tenant_id: tenantId, deleted_at: null },
      }),
    ]);
    return { studentsCount, staffCount, storageUsedMb: 0 };
  }

  /**
   * Create a draft overage invoice (subscription_invoices) for a sub-tenant in
   * the owner's network. The target tenant is validated against the owner's
   * organizations; an unknown/foreign tenant falls back to the owner's own
   * tenant so cross-network billing is impossible. All money is Decimal(15,2).
   */
  async generateOverageInvoice(ownerTenantId: string, dto: OverageInvoiceDto) {
    if (!ownerTenantId) throw new ForbiddenException('Tenant context required');

    let targetTenantId = ownerTenantId;
    if (dto.tenantId && dto.tenantId !== ownerTenantId) {
      const orgs = await this.prisma.organizations.findMany({
        where: { tenant_id: ownerTenantId },
        select: { id: true },
        take: 100,
      });
      const inNetwork = await this.prisma.tenants.findFirst({
        where: {
          id: dto.tenantId,
          organizations: { some: { id: { in: orgs.map((o) => o.id) } } },
        },
        select: { id: true },
      });
      if (!inNetwork) {
        throw new NotFoundException('Tenant not found in owner network');
      }
      targetTenantId = dto.tenantId;
    }

    const total = dto.items.reduce(
      (sum, item) => sum.add(new Prisma.Decimal(item.amount)),
      new Prisma.Decimal(0),
    );

    const now = new Date();
    const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    const invoiceNumber = `OVG-${now.getFullYear()}${String(
      now.getMonth() + 1,
    ).padStart(2, '0')}-${now.getTime().toString(36).toUpperCase()}`;

    return this.prisma.subscription_invoices.create({
      data: {
        tenant_id: targetTenantId,
        invoice_number: invoiceNumber,
        amount: total,
        total_amount: total,
        billing_period_start: periodStart,
        billing_period_end: periodEnd,
        due_date: periodEnd,
        status: 'draft',
        line_items: dto.items as unknown as Prisma.InputJsonValue,
      },
    });
  }

  /**
   * Create (or idempotently return) a draft subscription invoice for a single
   * plan instance over an explicit billing period. Cross-tenant plan instances
   * 404. Delegates to runGenerateInvoice to stay under the god-file limit.
   */
  generateInvoice(tenantId: string, dto: GenerateInvoiceDto) {
    return runGenerateInvoice(this.prisma, tenantId, dto);
  }

  /** R81: tenant-scoped plan instances for GET /owner/plan-instances. */
  listPlanInstances(tenantId: string, status?: string, limit?: number) {
    return listPlanInstances(this.prisma, tenantId, status, limit);
  }
}
