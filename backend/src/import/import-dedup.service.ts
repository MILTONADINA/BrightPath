import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DedupGuardianDto } from './dto/import-dedup.dto';
import { DedupStaffDto } from './dto/import-dedup.dto';
import { DedupStudentDto } from './dto/import-dedup.dto';
import { loadAllNameDobCandidates } from './import-dedup-complete-read.helper';
import { exactInsensitive } from '../common/exact-identifier.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  importGuardianScopeWhere,
  importOrganizationRecordWhere,
  requireImportOrganizationScope,
} from './import-organization-scope.helper';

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
  async dedupStaff(
    userId: string,
    dto: DedupStaffDto,
    scopeValue: ActorOrganizationScope | undefined,
  ): Promise<DedupResult> {
    const scope = requireImportOrganizationScope(scopeValue);
    const tenantId = await this.tenant(userId);
    if (!tenantId || !dto.email) return CREATE;
    const profile = await this.prisma.profiles.findFirst({
      where: {
        tenant_id: tenantId,
        ...importOrganizationRecordWhere(scope),
        email: exactInsensitive(dto.email),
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
    scopeValue: ActorOrganizationScope | undefined,
  ): Promise<DedupResult> {
    const scope = requireImportOrganizationScope(scopeValue);
    const tenantId = await this.tenant(userId);
    if (!tenantId) return CREATE;

    if (dto.admissionNumber) {
      const exact = await this.prisma.students.findFirst({
        where: {
          tenant_id: tenantId,
          ...importOrganizationRecordWhere(scope),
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
        scope,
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
    organizationScope: ActorOrganizationScope,
    fullName: string,
    dateOfBirth: string,
  ): Promise<string | null> {
    const dob = new Date(dateOfBirth);
    if (Number.isNaN(dob.getTime())) return null;
    const candidates = await loadAllNameDobCandidates(
      this.prisma,
      tenantId,
      organizationScope,
      dob,
    );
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
    scopeValue: ActorOrganizationScope | undefined,
  ): Promise<DedupResult> {
    const scope = requireImportOrganizationScope(scopeValue);
    const tenantId = await this.tenant(userId);
    if (!tenantId || (!dto.email && !dto.phone)) return CREATE;

    if (dto.email) {
      const byEmail = await this.prisma.guardians.findFirst({
        where: {
          tenant_id: tenantId,
          ...importGuardianScopeWhere(tenantId, scope),
          email: exactInsensitive(dto.email),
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
          ...importGuardianScopeWhere(tenantId, scope),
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
