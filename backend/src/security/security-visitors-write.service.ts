import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CheckInVisitorDto } from './dto/security-extras.dto';

interface VisitorRow {
  id: string;
  tenant_id: string;
  visitor_name: string;
  visitor_phone: string | null;
  purpose: string;
  visiting: string;
  badge_number: string | null;
  check_in_time: Date;
  check_out_time: Date | null;
  vehicle_registration: string | null;
  visitor_id_type: string | null;
  visitor_id_number: string | null;
  status: string;
  notes: string | null;
  created_at: Date;
}

/**
 * SecurityVisitorsWriteService — visitor check-in / check-out writes for the
 * on-prem security console. tenant_id is resolved from the caller's profile;
 * check-out re-asserts the row belongs to the caller's tenant before mutating.
 */
@Injectable()
export class SecurityVisitorsWriteService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenantOf(userId: string): Promise<string | null> {
    if (!userId) return null;
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return profile?.tenant_id ?? null;
  }

  /** Register a new visitor as checked in. */
  async checkIn(callerId: string, dto: CheckInVisitorDto) {
    const tenantId = await this.tenantOf(callerId);
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const now = new Date();
    const row = await this.prisma.visitor_logs.create({
      data: {
        tenant_id: tenantId,
        visitor_name: dto.visitor_name,
        visitor_phone: dto.visitor_phone ?? null,
        purpose: dto.purpose,
        // visiting is NOT NULL in the schema; the portal treats it as optional.
        visiting: dto.visiting ?? '',
        vehicle_registration: dto.vehicle_registration ?? null,
        check_in_time: now,
        status: 'checked_in',
        created_at: now,
        updated_at: now,
      },
    });
    return this.map(row);
  }

  /** Mark an on-site visitor as checked out (tenant-scoped). */
  async checkOut(callerId: string, visitorLogId: string) {
    const tenantId = await this.tenantOf(callerId);
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    // R73: compare-and-set on status='checked_in' so a double-click / retry /
    // concurrent checkout can't re-stamp the audited exit-time (the old
    // unconditional update overwrote check_out_time with a later timestamp).
    // Mirrors the guarded processGatePass CAS in the same module.
    const now = new Date();
    const { count } = await this.prisma.visitor_logs.updateMany({
      where: { id: visitorLogId, tenant_id: tenantId, status: 'checked_in' },
      data: { status: 'checked_out', check_out_time: now, updated_at: now },
    });
    if (count === 0) {
      // Distinguish "no such log for this tenant" (404) from "already out" (409).
      const existing = await this.prisma.visitor_logs.findFirst({
        where: { id: visitorLogId, tenant_id: tenantId },
        select: { id: true },
      });
      if (!existing) throw new NotFoundException('Visitor log not found');
      throw new ConflictException('Visitor is already checked out');
    }
    const row = await this.prisma.visitor_logs.findFirst({
      where: { id: visitorLogId, tenant_id: tenantId },
    });
    return this.map(row!);
  }

  private map(r: VisitorRow) {
    return {
      id: r.id,
      tenant_id: r.tenant_id,
      visitor_name: r.visitor_name,
      visitor_phone: r.visitor_phone,
      purpose: r.purpose,
      visiting: r.visiting,
      badge_number: r.badge_number,
      check_in_time: r.check_in_time,
      check_out_time: r.check_out_time,
      vehicle_registration: r.vehicle_registration,
      id_type: r.visitor_id_type,
      id_number: r.visitor_id_number,
      status: r.status,
      notes: r.notes,
      created_at: r.created_at,
    };
  }
}
