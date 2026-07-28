const NO_TIME_SET = "No time set";
const BARE_TIME = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?$/;

/**
 * Formats Prisma @db.Time values without applying the browser's timezone.
 *
 * WHY: rendering the backend's 1970-based ISO instant made route stops show a
 * raw 1970 timestamp, while local Date accessors shifted "07:30" to the user's
 * timezone. @db.Time is a wall-clock value, so ISO inputs use UTC components.
 */
export function formatWallClockTime(value?: string | null): string {
  if (!value) return NO_TIME_SET;

  const bareTime = BARE_TIME.exec(value);
  if (bareTime) return `${bareTime[1]}:${bareTime[2]}`;

  const instant = new Date(value);
  if (Number.isNaN(instant.getTime())) return NO_TIME_SET;

  const hours = String(instant.getUTCHours()).padStart(2, "0");
  const minutes = String(instant.getUTCMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}
