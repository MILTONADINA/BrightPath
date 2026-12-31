/** Load units from one box per kind; null when none is given or one is malformed. */
export function readLoadUnits(raw: Record<string, string>): Record<string, number> | null {
  const given = Object.entries(raw).filter(([, value]) => value.trim());
  if (given.length === 0 || given.some(([, value]) => !/^\d+$/.test(value.trim()))) return null;
  return Object.fromEntries(given.map(([kind, value]) => [kind, Number(value)]));
}
