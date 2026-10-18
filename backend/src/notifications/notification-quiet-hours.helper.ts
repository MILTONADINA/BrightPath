/** Resolve quiet hours in the tenant timezone, falling back to UTC. */
export function isInNotificationQuietHours(
  start: string,
  end: string,
  timezone: string,
): boolean {
  let nowInTimezone: Date;
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: 'numeric',
      minute: 'numeric',
      hour12: false,
    });
    const parts = formatter.formatToParts(new Date());
    const hour = parseInt(
      parts.find((part) => part.type === 'hour')?.value ?? '0',
      10,
    );
    const minute = parseInt(
      parts.find((part) => part.type === 'minute')?.value ?? '0',
      10,
    );
    nowInTimezone = new Date(2000, 0, 1, hour, minute);
  } catch {
    const now = new Date();
    nowInTimezone = new Date(
      2000,
      0,
      1,
      now.getUTCHours(),
      now.getUTCMinutes(),
    );
  }
  const [startHour, startMinute] = start.split(':').map(Number);
  const [endHour, endMinute] = end.split(':').map(Number);
  const current = nowInTimezone.getHours() * 60 + nowInTimezone.getMinutes();
  const starts = startHour * 60 + startMinute;
  const ends = endHour * 60 + endMinute;
  return starts <= ends
    ? current >= starts && current < ends
    : current >= starts || current < ends;
}
