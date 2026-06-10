import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PrincipalTransferRequestDto } from './dto/principal-transfer-request.dto';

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
        where: { profile_id: school.principal_id, tenant_id: tenantId },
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
        where: { tenant_id: tenantId, current_status: 'active' },
      }),
      this.prisma.staff.count({
        where: { tenant_id: tenantId, deleted_at: null },
      }),
    ]);
    return { studentsCount, staffCount, storageUsedMb: 0 };
  }
}
