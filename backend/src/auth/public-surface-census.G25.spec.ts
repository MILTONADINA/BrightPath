import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

interface Operation {
  id: string;
  auth_class: string;
  public_marker: boolean;
  proof?: string;
}

interface Inventory {
  operations: Operation[];
  no_effect_by_construction: { id: string; reason: string }[];
}

function inventory(path: string): Inventory {
  const value: unknown = JSON.parse(readFileSync(path, 'utf8'));
  if (!value || typeof value !== 'object' || !('operations' in value)) {
    throw new Error('Missing operation inventory');
  }
  const operations = value.operations;
  if (!Array.isArray(operations))
    throw new Error('Invalid operation inventory');
  const parsed: Operation[] = [];
  for (const operation of operations) {
    if (
      !operation ||
      typeof operation !== 'object' ||
      !('id' in operation) ||
      typeof operation.id !== 'string' ||
      !('auth_class' in operation) ||
      typeof operation.auth_class !== 'string' ||
      !('public_marker' in operation) ||
      typeof operation.public_marker !== 'boolean'
    ) {
      throw new Error('Invalid operation entry');
    }
    parsed.push({
      id: operation.id,
      auth_class: operation.auth_class,
      public_marker: operation.public_marker,
      ...('proof' in operation && typeof operation.proof === 'string'
        ? { proof: operation.proof }
        : {}),
    });
  }
  const exemptions: { id: string; reason: string }[] = [];
  if ('no_effect_by_construction' in value) {
    if (!Array.isArray(value.no_effect_by_construction))
      throw new Error('Invalid construction exemptions');
    for (const entry of value.no_effect_by_construction) {
      if (
        !entry ||
        typeof entry !== 'object' ||
        !('id' in entry) ||
        typeof entry.id !== 'string' ||
        !('reason' in entry) ||
        typeof entry.reason !== 'string' ||
        entry.reason.trim().length === 0
      )
        throw new Error('Construction exemption needs an id and reason');
      exemptions.push({ id: entry.id, reason: entry.reason });
    }
  }
  return { operations: parsed, no_effect_by_construction: exemptions };
}

const generated = inventory(join(__dirname, '../../operation-catalogue.json'));
const enumeration = inventory(
  join(__dirname, 'public-surface-enumeration.json'),
);

describe('G2.5 generated operation census', () => {
  it('preserves the complete conservative selection, including unresolved auth', () => {
    const selected = generated.operations.filter(
      (operation) =>
        operation.public_marker || operation.auth_class !== 'supabase-session',
    );
    expect(selected.length).toBeGreaterThan(0);
    expect(
      enumeration.operations.map(({ id, auth_class, public_marker }) => ({
        id,
        auth_class,
        public_marker,
      })),
    ).toEqual(selected);
    const ids = enumeration.operations.map((operation) => operation.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('fails for a public operation missing from the machine-readable enumeration', () => {
    const enumerated = new Set(
      enumeration.operations.map((operation) => operation.id),
    );
    expect(
      generated.operations
        .filter((operation) => operation.public_marker)
        .filter((operation) => !enumerated.has(operation.id)),
    ).toEqual([]);
  });

  it('fails for every public operation without a behavioral proof or reasoned construction exemption', () => {
    const exemptions = new Set(
      enumeration.no_effect_by_construction.map(({ id }) => id),
    );
    expect(exemptions.size).toBe(enumeration.no_effect_by_construction.length);
    for (const { id, reason } of enumeration.no_effect_by_construction) {
      expect(
        enumeration.operations.some((operation) => operation.id === id),
      ).toBe(true);
      expect(reason).not.toMatch(/[\r\n]/);
    }
    expect(
      enumeration.operations
        .filter(
          (operation) =>
            operation.public_marker &&
            !exemptions.has(operation.id) &&
            !operation.proof?.match(/^.+\.spec\.ts:.+\S$/),
        )
        .map(({ id }) => id),
    ).toEqual([]);
  });

  it('every supplied proof names a local spec file rather than a missing artifact', () => {
    const files = enumeration.operations.flatMap((operation) =>
      operation.proof ? [operation.proof.split(':')[0]] : [],
    );
    expect(files.length).toBeGreaterThanOrEqual(39);
    expect(
      files.filter(
        (file) => !/^public-surface-[a-z0-9-]+\.G25\.spec\.ts$/.test(file),
      ),
    ).toEqual([]);
    expect(files.filter((file) => !existsSync(join(__dirname, file)))).toEqual(
      [],
    );
  });
});
