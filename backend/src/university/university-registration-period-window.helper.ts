import { schoolSemester } from './school-semester.helper';
import type { Prisma } from '@prisma/client';
import { isRegistrationWindowOpen } from './university-registration-transition.helper';

/** Which interval of the effective period version decides the instant. */
export type RegistrationWindowPhase = 'registration' | 'add_drop';

export interface RegistrationWindow {
  open: boolean;
  source: 'period_version' | 'semester';
  periodKey: string | null;
  periodVersion: number | null;
}

const CLOSED_UNBOUND: RegistrationWindow = {
  open: false,
  source: 'period_version',
  periodKey: null,
  periodVersion: null,
};

/** The calendar date (YYYY-MM-DD) of an instant in an IANA timezone; null for an unknown zone. */
export function localDateIn(now: Date, timezone: string): string | null {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const part = (type: string) => parts.find((p) => p.type === type)?.value;
    const year = part('year');
    const month = part('month');
    const day = part('day');
    return year && month && day ? `${year}-${month}-${day}` : null;
  } catch {
    // An unknown timezone cannot place the instant: the window stays closed.
    return null;
  }
}

/** A @db.Date column as its stored calendar date. */
function storedDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

/**
 * FR-003 / FR-002 / BP-BLUEPRINT-0505-001: the effective registration window.
 * Every requested offering with a publication is bound to one exact period
 * version (period_key + period_version) of the same tenant and leaf school;
 * that version's interval decides the instant, judged as a calendar date in the
 * period's stored timezone, both ends inclusive:
 *   registration: registration_start..registration_end
 *   add_drop:     registration_start..add_drop_end
 * Offerings bound to different period versions, a mix of published and
 * unpublished offerings, a missing period version or an unknown timezone keep
 * the window closed (deny by default). Only when no requested offering is
 * published does the legacy semester window decide (source 'semester'); a
 * missing semester is closed.
 */
export async function resolveRegistrationWindow(
  tx: Prisma.TransactionClient,
  input: {
    tenantId: string;
    organizationId: string;
    offeringIds: string[];
    semester: {
      id: string;
      registration_start: Date;
      add_drop_deadline: Date;
    } | null;
    phase: RegistrationWindowPhase;
    now: Date;
  },
): Promise<RegistrationWindow> {
  const leaf = {
    tenant_id: input.tenantId,
    organization_id: input.organizationId,
  };
  const offeringIds = [...new Set(input.offeringIds)];
  const publications = offeringIds.length
    ? await tx.tertiary_offering_publications.findMany({
        where: { ...leaf, offering_id: { in: offeringIds } },
        select: { offering_id: true, period_key: true, period_version: true },
        take: offeringIds.length,
      })
    : [];

  if (publications.length === 0) {
    return {
      open: Boolean(
        input.semester &&
        (await schoolSemester(
          tx,
          input.tenantId,
          input.organizationId,
          input.semester.id,
        )) &&
        isRegistrationWindowOpen(input.semester, input.now),
      ),
      source: 'semester',
      periodKey: null,
      periodVersion: null,
    };
  }

  const published = new Set(publications.map((p) => p.offering_id));
  if (offeringIds.some((id) => !published.has(id))) return CLOSED_UNBOUND;
  const bindings = new Set(
    publications.map((p) => `${p.period_key}\u0000${p.period_version}`),
  );
  if (bindings.size !== 1) return CLOSED_UNBOUND;

  const { period_key: periodKey, period_version: periodVersion } =
    publications[0];
  const closed: RegistrationWindow = {
    open: false,
    source: 'period_version',
    periodKey,
    periodVersion,
  };
  const period = await tx.tertiary_academic_period_versions.findFirst({
    where: { ...leaf, period_key: periodKey, version: periodVersion },
    select: {
      timezone: true,
      registration_start: true,
      registration_end: true,
      add_drop_end: true,
    },
  });
  if (!period) return closed;

  const today = localDateIn(input.now, period.timezone);
  if (!today) return closed;
  const end =
    input.phase === 'registration'
      ? period.registration_end
      : period.add_drop_end;
  const open =
    today >= storedDate(period.registration_start) && today <= storedDate(end);
  return { ...closed, open };
}

/** Alias kept for the transition path: the window decision type. */
export type RegistrationWindowDecision = RegistrationWindow;

interface PeriodVersionRow {
  period_key: string;
  version: number;
  timezone: string;
  registration_start: Date;
  registration_end: Date;
  add_drop_end: Date;
}

/** The calendar day of `now` in an IANA timezone; null when the zone is invalid. */
export function localDayIn(timezone: string, now: Date): string | null {
  return localDateIn(now, timezone);
}

/** Inclusive period interval judged on the period's own calendar day. */
export function isPeriodWindowOpen(
  period: PeriodVersionRow,
  phase: RegistrationWindowPhase,
  now: Date,
): boolean {
  const today = localDayIn(period.timezone, now);
  if (!today) return false;
  const end =
    phase === 'registration' ? period.registration_end : period.add_drop_end;
  return (
    today >= storedDate(period.registration_start) && today <= storedDate(end)
  );
}

/** True once the inclusive add/drop end day has passed in the period's timezone. */
function isAfterPeriodAddDropEnd(period: PeriodVersionRow, now: Date): boolean {
  const today = localDayIn(period.timezone, now);
  return today !== null && today > storedDate(period.add_drop_end);
}

/**
 * FR-009 late override: true only when every touched offering is past its
 * deadline, judged by its bound period version (in that period's timezone) or,
 * when unpublished, by the semester add/drop deadline (UTC day). A missing
 * bound period version is never "after the deadline" (deny by default).
 */
export async function isAfterEffectiveAddDropDeadline(
  tx: Prisma.TransactionClient,
  input: {
    tenantId: string;
    organizationId: string;
    offeringIds: string[];
    semester: { id: string; add_drop_deadline: Date };
    now: Date;
  },
): Promise<boolean> {
  const leaf = {
    tenant_id: input.tenantId,
    organization_id: input.organizationId,
  };
  const ids = [...new Set(input.offeringIds)];
  if (ids.length === 0) return false;
  const publications = await tx.tertiary_offering_publications.findMany({
    where: { ...leaf, offering_id: { in: ids } },
    select: { offering_id: true, period_key: true, period_version: true },
    take: ids.length,
  });
  const periods = await Promise.all(
    publications.map((p) =>
      tx.tertiary_academic_period_versions.findFirst({
        where: { ...leaf, period_key: p.period_key, version: p.period_version },
        select: {
          period_key: true,
          version: true,
          timezone: true,
          registration_start: true,
          registration_end: true,
          add_drop_end: true,
        },
      }),
    ),
  );
  if (periods.some((p) => p === null)) return false;
  const periodsPast = periods.every(
    (p) => p !== null && isAfterPeriodAddDropEnd(p, input.now),
  );
  const published = new Set(publications.map((p) => p.offering_id));
  const unpublished = ids.some((id) => !published.has(id));
  return (
    periodsPast &&
    (!unpublished ||
      ((await schoolSemester(
        tx,
        input.tenantId,
        input.organizationId,
        input.semester.id,
      )) &&
        storedDate(input.now) > storedDate(input.semester.add_drop_deadline)))
  );
}
