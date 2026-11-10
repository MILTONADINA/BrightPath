import { tenantWallClockToUtc } from '../common/tenant-timezone.util';

const LOCAL_DATETIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

export type LmsLocalInterval = 'ok' | 'gap' | 'overlap' | 'invalid';

/** The tenant wall clock at an instant as `YYYY-MM-DDTHH:mm`, plus its offset from UTC. */
function wallClockAt(
  timezone: string,
  instantMs: number,
): { local: string; offsetMs: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(new Date(instantMs));
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value);
  const hour = get('hour') === 24 ? 0 : get('hour');
  const asUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    hour,
    get('minute'),
    get('second'),
  );
  const pad = (n: number, w = 2) => String(n).padStart(w, '0');
  return {
    local: `${pad(get('year'), 4)}-${pad(get('month'))}-${pad(get('day'))}T${pad(hour)}:${pad(get('minute'))}`,
    offsetMs: asUtc - instantMs,
  };
}

/**
 * US-65.2 / FR-002: a school-local due value must name exactly one instant. A value in a
 * daylight-saving gap (it never occurred) or overlap (it occurred twice) is ambiguous and
 * blocks publication until the teacher disambiguates it. Every offset in force within a day
 * of the value is tried; the number of distinct instants that read back as the same wall
 * clock decides the class.
 */
export function classifyLocalInterval(
  timezone: string,
  local: string,
): LmsLocalInterval {
  const match = LOCAL_DATETIME.exec(local);
  if (!match) return 'invalid';
  const [, y, mo, d, h, mi] = match.map(Number);
  const asUtc = Date.UTC(y, mo - 1, d, h, mi, 0);
  if (new Date(asUtc).getUTCMonth() !== mo - 1 || h > 23 || mi > 59) {
    return 'invalid';
  }
  try {
    const day = 24 * 60 * 60 * 1000;
    const offsets = new Set(
      [-day, 0, day].map(
        (shift) => wallClockAt(timezone, asUtc + shift).offsetMs,
      ),
    );
    const instants = new Set<number>();
    for (const offset of offsets) {
      const instant = asUtc - offset;
      if (wallClockAt(timezone, instant).local === local) instants.add(instant);
    }
    if (instants.size === 0) return 'gap';
    return instants.size === 1 ? 'ok' : 'overlap';
  } catch {
    return 'invalid';
  }
}

/** The canonical instant for an unambiguous school-local value. */
export function localToInstant(timezone: string, local: string): Date {
  return tenantWallClockToUtc(timezone, local);
}

/** The school-local `YYYY-MM-DDTHH:mm:ss` reading of an instant (receipt local value). */
export function instantToLocal(timezone: string, instant: Date): string {
  const { local } = wallClockAt(timezone, instant.getTime());
  const seconds = String(
    new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      second: '2-digit',
    })
      .formatToParts(instant)
      .find((p) => p.type === 'second')?.value ?? '0',
  ).padStart(2, '0');
  return `${local}:${seconds}`;
}

/** The timezone-database and calendar version a stored local value was resolved under. */
export function tzCalendarVersion(): string {
  const tzdata = (process.versions as Record<string, string | undefined>).tz;
  return `tzdata-${tzdata ?? 'unknown'}/gregory`;
}
