import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PrincipalTransferRequestDto } from './dto/principal-transfer-request.dto';
import { OverageInvoiceDto } from './dto/overage-invoice.dto';
import { GenerateInvoiceDto } from './dto/generate-invoice.dto';
import {
  runGenerateInvoice,
  runGenerateOverageInvoice,
  listPlanInstances,
} from './owner-invoice.helper';
import { listOwnerTransferRequests } from './owner-principal-transfer.helper';
import { createOwnerPrincipalTransferRequest } from './owner-principal-transfer-write.helper';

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
    return createOwnerPrincipalTransferRequest(this.prisma, dto, tenantId);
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
   * child tenants (settings.parent_tenant_id linkage); an unknown/foreign
   * tenant 404s so cross-network billing is impossible. Money is Decimal(15,2).
   */
  async generateOverageInvoice(ownerTenantId: string, dto: OverageInvoiceDto) {
    if (!ownerTenantId) throw new ForbiddenException('Tenant context required');

    let targetTenantId = ownerTenantId;
    if (dto.tenantId && dto.tenantId !== ownerTenantId) {
      // Network membership is the settings.parent_tenant_id linkage set at
      // createInstitution — mirror OwnerNetworkService.getInstitutions. The
      // old organizations-relation predicate could never match a child tenant.
      const inNetwork = await this.prisma.tenants.findFirst({
        where: {
          id: dto.tenantId,
          settings: { path: ['parent_tenant_id'], equals: ownerTenantId },
        },
        select: { id: true },
      });
      if (!inNetwork) {
        throw new NotFoundException('Tenant not found in owner network');
      }
      targetTenantId = dto.tenantId;
    }

    // Idempotency + create delegated to the helper (god-file limit): a retry
    // for the same tenant + billing period returns the existing draft.
    return runGenerateOverageInvoice(this.prisma, targetTenantId, dto.items);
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

  /** Tenant-scoped principal-transfer requests for GET /owner/principal-transfer-requests. */
  listPrincipalTransferRequests(tenantId: string) {
    return listOwnerTransferRequests(this.prisma, tenantId);
  }
}
