import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DedupGuardianDto } from './dto/import-dedup.dto';
import { DedupStaffDto } from './dto/import-dedup.dto';
import { DedupStudentDto } from './dto/import-dedup.dto';

export interface DedupResult {
  action: 'create' | 'update' | 'skip';
  matchedId?: string;
  matchReason?: string;
  confidence: 'high' | 'medium' | 'low';
}

const CREATE: DedupResult = { action: 'create', confidence: 'high' };

/**
 * Deterministic duplicate detection for the bulk-import flow. Strong natural
 * keys (email, staff/admission number) resolve to a high-confidence `update`;
 * soft signals (name + DOB) are flagged as a `skip` and never auto-merged.
 * Tenant is always resolved from the caller's JWT.
 */
@Injectable()
export class ImportDedupService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** Staff dedup by profile email (case-insensitive). */
  async dedupStaff(userId: string, dto: DedupStaffDto): Promise<DedupResult> {
    const tenantId = await this.tenant(userId);
    if (!tenantId || !dto.email) return CREATE;
    const profile = await this.prisma.profiles.findFirst({
      where: {
        tenant_id: tenantId,
        email: { equals: dto.email, mode: 'insensitive' },
      },
      select: { id: true },
    });
    return profile
      ? {
          action: 'update',
          matchedId: profile.id,
          matchReason: 'email',
          confidence: 'high',
        }
      : CREATE;
  }

  /** Student dedup by admission number (strong) then name + DOB (soft). */
  async dedupStudent(
    userId: string,
    dto: DedupStudentDto,
  ): Promise<DedupResult> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return CREATE;

    if (dto.admissionNumber) {
      const exact = await this.prisma.students.findFirst({
        where: {
          tenant_id: tenantId,
          admission_number: dto.admissionNumber,
          deleted_at: null,
        },
        select: { id: true },
      });
      if (exact) {
        return {
          action: 'update',
          matchedId: exact.id,
          matchReason: 'admission_number',
          confidence: 'high',
        };
      }
    }

    if (dto.fullName && dto.dateOfBirth) {
      const soft = await this.matchByNameDob(
        tenantId,
        dto.fullName,
        dto.dateOfBirth,
      );
      if (soft) {
        return {
          action: 'skip',
          matchedId: soft,
          matchReason: 'full_name+date_of_birth',
          confidence: 'medium',
        };
      }
    }

    return CREATE;
  }

  private async matchByNameDob(
    tenantId: string,
    fullName: string,
    dateOfBirth: string,
  ): Promise<string | null> {
    const dob = new Date(dateOfBirth);
    if (Number.isNaN(dob.getTime())) return null;
    const candidates = await this.prisma.students.findMany({
      where: { tenant_id: tenantId, date_of_birth: dob, deleted_at: null },
      select: {
        id: true,
        first_name: true,
        middle_name: true,
        last_name: true,
      },
      take: 1000,
    });
    const target = fullName.trim().toLowerCase().replace(/\s+/g, ' ');
    for (const c of candidates) {
      const name = [c.first_name, c.middle_name, c.last_name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .replace(/\s+/g, ' ');
      if (name === target) return c.id;
    }
    return null;
  }

  /** Guardian dedup by email OR phone (primary/secondary). */
  async dedupGuardian(
    userId: string,
    dto: DedupGuardianDto,
  ): Promise<DedupResult> {
    const tenantId = await this.tenant(userId);
    if (!tenantId || (!dto.email && !dto.phone)) return CREATE;

    if (dto.email) {
      const byEmail = await this.prisma.guardians.findFirst({
        where: {
          tenant_id: tenantId,
          email: { equals: dto.email, mode: 'insensitive' },
        },
        select: { id: true },
      });
      if (byEmail) {
        return {
          action: 'update',
          matchedId: byEmail.id,
          matchReason: 'email',
          confidence: 'high',
        };
      }
    }

    if (dto.phone) {
      const byPhone = await this.prisma.guardians.findFirst({
        where: {
          tenant_id: tenantId,
          OR: [{ phone_primary: dto.phone }, { phone_secondary: dto.phone }],
        },
        select: { id: true },
      });
      if (byPhone) {
        return {
          action: 'update',
          matchedId: byPhone.id,
          matchReason: 'phone',
          confidence: 'high',
        };
      }
    }

    return CREATE;
  }
}
