import { randomUUID } from 'node:crypto';

type Row = Record<string, unknown>;

function object(value: unknown): value is Row {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// Evaluate the shipped Prisma predicates, rather than returning canned rows.
function matches(row: Row, where: unknown): boolean {
  if (!object(where)) return true;
  return Object.entries(where).every(([key, value]) => {
    if (value === undefined) return true;
    if (key === 'OR' && Array.isArray(value))
      return value.some((part: unknown) => matches(row, part));
    if (key === 'AND' && Array.isArray(value))
      return value.every((part: unknown) => matches(row, part));
    const stored = row[key];
    if (!object(value)) return stored === value;
    if ('startsWith' in value)
      return (
        typeof stored === 'string' &&
        stored.startsWith(String(value.startsWith))
      );
    if (Array.isArray(value.in)) return value.in.includes(stored);
    if (Array.isArray(value.path)) {
      let nested = stored;
      for (const part of value.path)
        nested = object(nested) ? nested[String(part)] : undefined;
      return nested === value.equals;
    }
    throw new Error(`Unsupported memory predicate: ${key}`);
  });
}

export function consentMemory() {
  const rows: Row[] = [];
  const profiles: Row[] = [];
  const roles: Row[] = [];
  const reads: unknown[] = [];
  const hooks: { beforeUpdate?: () => void } = {};
  const delegate = (table: Row[]) => ({
    findFirst: ({ where }: { where?: unknown }) => {
      const row = table.find((candidate) => matches(candidate, where)) ?? null;
      if (table === rows && row) reads.push(row.id);
      return Promise.resolve(row);
    },
    findMany: ({ where, take }: { where?: unknown; take?: number }) =>
      Promise.resolve(
        table.filter((row) => matches(row, where)).slice(0, take),
      ),
    create: ({ data }: { data: Row }) => {
      const row = { id: randomUUID(), ...data };
      table.push(row);
      return Promise.resolve(row);
    },
    updateMany: ({ where, data }: { where: unknown; data: Row }) => {
      hooks.beforeUpdate?.();
      const selected = table.filter((row) => matches(row, where));
      selected.forEach((row) => Object.assign(row, data));
      return Promise.resolve({ count: selected.length });
    },
  });
  return {
    rows,
    profiles,
    roles,
    reads,
    hooks,
    prisma: {
      tenant_settings: delegate(rows),
      profiles: delegate(profiles),
      user_roles: delegate(roles),
      students: delegate([]),
      staff: delegate([]),
      // The canonical-grant read of the school-authority guard: none here.
      $queryRaw: () => Promise.resolve([]),
    },
  };
}
