import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import {
  allocateBedAtomic,
  BedAllocationInput,
  notEligible,
} from './boarding-bed-allocation-write.helper';
import {
  findPlacementReplay,
  placementEffectDigest,
} from './boarding-placement-effect.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  boardingBedAllocationWhere,
  boardingStudentWhere,
  TENANT_WIDE_BOARDING_SCOPE,
} from './boarding-organization-scope.helper';
import {
  type BedAllocationListQuery,
  listBedAllocations,
} from './boarding-operational-list.helper';

@Injectable()
export class BoardingAllocationsService {
  constructor(private prisma: PrismaService) {}

  async allocateBed(data: BedAllocationInput) {
    const scope = data.organizationScope ?? TENANT_WIDE_BOARDING_SCOPE;
    // R9-04: tenant guard on the client-supplied studentId (service_role
    // bypasses RLS; the FK alone would let a tenant-A admin bind a tenant-B
    // student and leak PII via findBedAllocations). 404 on miss BEFORE any write.
    const student = await this.prisma.students.findFirst({
      where: {
        id: data.studentId,
        ...boardingStudentWhere(data.tenantId, scope),
      },
      select: { id: true, organization_id: true },
    });
    if (!student) throw new NotFoundException('Student not found');

    // FR-012: a replay of a recorded intent returns that placement before the
    // one-active-bed preflight, which would otherwise refuse the replay itself.
    const replay = await findPlacementReplay(
      this.prisma,
      data.tenantId,
      scope,
      data.intentId,
      placementEffectDigest(data),
    );
    if (replay) return replay;

    const existing = await this.prisma.bed_allocations.findFirst({
      where: {
        student_id: data.studentId,
        status: 'occupied',
        ...boardingBedAllocationWhere(data.tenantId, scope),
      },
    });
    if (existing)
      throw notEligible('Student already has an active bed allocation');

    const currentYear = await this.prisma.academic_years.findFirst({
      where: { tenant_id: data.tenantId, is_current: true },
    });
    if (!currentYear)
      throw new BadRequestException(
        'No current academic year found for tenant',
      );

    return allocateBedAtomic(
      this.prisma,
      { ...data, organizationScope: scope },
      currentYear,
    );
  }

  // Warden Approve/Reject on a pending allocation (pending -> active|rejected),
  // exactly once.
  async transitionAllocationStatus(
    allocationId: string,
    tenantId: string,
    target: 'active' | 'rejected',
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    // Atomic tenant-scoped compare-and-set on status='pending' — concurrent
    // approvals cannot both win. allocation_date is @db.Date → local day.
    const allocationDate = await startOfTenantLocalDay(this.prisma, tenantId);
    const { count } = await this.prisma.bed_allocations.updateMany({
      where: {
        id: allocationId,
        status: 'pending',
        ...boardingBedAllocationWhere(tenantId, scope),
      },
      data: {
        status: target,
        ...(target === 'active' ? { allocation_date: allocationDate } : {}),
      },
    });

    if (count === 0) {
      // 404 (not in tenant) vs 409 (no longer pending) for the warden UI.
      const existing = await this.prisma.bed_allocations.findFirst({
        where: {
          id: allocationId,
          ...boardingBedAllocationWhere(tenantId, scope),
        },
        select: { id: true },
      });
      if (!existing) throw new NotFoundException('Allocation not found');
      throw new ConflictException('Allocation is no longer pending');
    }

    const updated = await this.prisma.bed_allocations.findFirst({
      where: {
        id: allocationId,
        ...boardingBedAllocationWhere(tenantId, scope),
      },
      include: {
        students: { select: STUDENT_IDENTITY_SELECT },
        dormitory_rooms: { include: { dormitories: true } },
      },
    });
    return updated;
  }

  async endBedAllocation(
    allocationId: string,
    tenantId: string,
    endDate: Date,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    const { count } = await this.prisma.bed_allocations.updateMany({
      where: {
        id: allocationId,
        status: 'occupied',
        deallocation_date: null,
        allocation_date: { lte: endDate },
        ...boardingBedAllocationWhere(tenantId, scope),
      },
      data: {
        deallocation_date: endDate,
        status: 'vacated',
        updated_at: new Date(),
      },
    });
    if (count === 1) {
      return this.prisma.bed_allocations.findFirst({
        where: {
          id: allocationId,
          ...boardingBedAllocationWhere(tenantId, scope),
        },
      });
    }
    const allocation = await this.prisma.bed_allocations.findFirst({
      where: {
        id: allocationId,
        ...boardingBedAllocationWhere(tenantId, scope),
      },
      select: { allocation_date: true, status: true },
    });
    if (!allocation) throw new NotFoundException('Allocation not found');
    if (endDate < allocation.allocation_date) {
      throw new BadRequestException(
        'Allocation end date cannot be before its start date',
      );
    }
    throw new ConflictException('Allocation is no longer occupied');
  }

  async findBedAllocations(
    tenantId: string,
    filters?: BedAllocationListQuery,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    return listBedAllocations(this.prisma, tenantId, filters, scope);
  }
}
