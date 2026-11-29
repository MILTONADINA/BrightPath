/** Parses "kind=value" lines; returns null when any line is malformed. */
export function parseLoadUnits(raw: string): Record<string, number> | null {
  const units: Record<string, number> = {};
  const lines = raw.split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return null;
  for (const line of lines) {
    const match = /^([A-Za-z0-9_.-]{1,64})\s*=\s*(\d+)$/.exec(line);
    if (!match || match[1] in units) return null;
    units[match[1]] = Number(match[2]);
  }
  return units;
}
