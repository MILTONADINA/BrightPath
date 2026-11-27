import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import {
  discloseOrCount,
  principalForVerifiedSchool,
} from '../common/domain-persistence-review/disclosure-wiring.helper';
import {
  persistenceNotFound,
  type DomainPersistenceActor,
} from './domain-persistence-identity.helper';
import type {
  DomainPersistenceSchoolCalendarQueryDto,
  DomainPersistenceSchoolCalendarVersionView,
} from './dto/domain-persistence-config.dto';
import { resolveSchoolCalendarVersion } from './school-calendar-version.helper';
import { tenantConfigDefinition } from './tenant-config-registry.helper';

/**
 * FR-012 / FR-005 (feature 14, BP-TENANT-CONFIG-VERSION-001): read path for
 * "the school calendar version effective on civil date D" for one leaf school.
 *
 * Feature 14 names no school-calendar table and no registered calendar
 * configuration key. The versions are therefore read from
 * tenant_config_versions under SCHOOL_CALENDAR_CONFIG_KEY, and the read is
 * DENIED (TENANT.CONFIG.KEY_UNKNOWN) until that key is registered, with its
 * own validator, in the tenant configuration key registry (open question).
 *
 * Backend Prisma runs as service_role and bypasses RLS, so every query carries
 * explicit tenant_id AND organization_id predicates. A request without tenant
 * or school scope selects nothing and never falls back to a platform/global
 * row; a foreign or out-of-scope school answers the same opaque not-found.
 * FR-003: each loaded version row is then passed through discloseOrCount
 * before any field is used, so a row outside the verified tenant and school
 * (or carrying a forged closed class) is dropped and counted, never projected.
 */
export const SCHOOL_CALENDAR_CONFIG_KEY = 'school.calendar';

/** Upper bound on candidate versions loaded for one resolution. */
export const SCHOOL_CALENDAR_VERSION_TAKE = 100;

const CIVIL_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** A real Gregorian civil day (YYYY-MM-DD) as a UTC-midnight @db.Date value. */
export function parseCivilDay(value: string): Date | null {
  if (!CIVIL_DATE.test(value)) return null;
  const day = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(day.getTime())) return null;
  return day.toISOString().slice(0, 10) === value ? day : null;
}

function calendarScopeMissing(): DomainException {
  return new DomainException(
    ErrorCode.PERSISTENCE_RESOURCE_NOT_FOUND,
    'School not found',
  );
}

@Injectable()
export class SchoolCalendarReader {
  constructor(private readonly prisma: PrismaService) {}

  async effectiveOn(
    actor: DomainPersistenceActor,
    query: DomainPersistenceSchoolCalendarQueryDto,
  ): Promise<DomainPersistenceSchoolCalendarVersionView> {
    // Missing tenant or school scope never selects an override (deny).
    if (!actor.tenantId || !query.organization_id) throw calendarScopeMissing();
    const day = parseCivilDay(query.on);
    if (!day) {
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'on must be a civil date (YYYY-MM-DD)',
      );
    }
    // No approved calendar key: deny by default rather than guess a source.
    if (!tenantConfigDefinition(SCHOOL_CALENDAR_CONFIG_KEY)) {
      throw new DomainException(
        ErrorCode.TENANT_CONFIG_KEY_UNKNOWN,
        'School calendar configuration key is not registered',
      );
    }
    if (!scopeCoversOrganization(actor.scope, query.organization_id)) {
      throw persistenceNotFound('School');
    }
    const school = await this.prisma.organizations.findFirst({
      where: { id: query.organization_id, tenant_id: actor.tenantId },
      select: { id: true },
    });
    if (!school) throw persistenceNotFound('School');

    const rows = await this.prisma.tenant_config_versions.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: query.organization_id,
        key: SCHOOL_CALENDAR_CONFIG_KEY,
        effective_from: { lte: day },
      },
      orderBy: [{ effective_from: 'desc' }, { version: 'desc' }],
      take: SCHOOL_CALENDAR_VERSION_TAKE,
      select: {
        tenant_id: true,
        organization_id: true,
        version: true,
        effective_from: true,
      },
    });
    const principal = principalForVerifiedSchool(
      actor.tenantId,
      actor.scope,
      school.id,
    );
    const disclosed = rows.flatMap((row) => {
      const scoped = {
        ...row,
        tenantId: row.tenant_id,
        organizationId: row.organization_id,
      };
      const op = 'settings.tenant-config.school-calendar.effective' as const;
      const kept = discloseOrCount(op, principal, scoped, true, () => row);
      return kept ? [kept] : [];
    });
    const effective = resolveSchoolCalendarVersion(
      { tenantId: actor.tenantId, organizationId: query.organization_id },
      query.on,
      disclosed,
    );
    return {
      organization_id: query.organization_id,
      on: query.on,
      version: effective?.version ?? null,
      effective_from: effective?.effective_from ?? null,
    };
  }
}
