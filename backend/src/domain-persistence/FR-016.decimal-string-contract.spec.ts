import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * FR-016 (feature 14) + FR-004 (BP-BLUEPRINT-0032-001): static contract check.
 *
 * Prisma @db.Decimal serializes to a JSON string, so every feature-14 wire
 * field carrying money or a Decimal MUST be declared as a string (with a
 * decimal pattern) and never as a TypeScript/OpenAPI number; every declared
 * DTO field carries a Swagger decorator so the regenerated OpenAPI, TypeScript
 * and Dart projections are exact. The clients that consume these contracts
 * MUST NOT convert a Decimal amount through a float.
 */
const REPO = resolve(__dirname, '..', '..', '..');

const DTO_FILES = [
  'backend/src/domain-persistence/dto/domain-persistence-config.dto.ts',
  'backend/src/domain-persistence/dto/domain-persistence-lifecycle.dto.ts',
  'backend/src/domain-persistence/dto/domain-persistence-provision.dto.ts',
  'backend/src/enrollments/dto/enrolment-exit-response.dto.ts',
  'backend/src/enrollments/dto/withdraw-enrollment.dto.ts',
];

/** Integer counters that are legitimately numbers (never money or Decimal). */
const INTEGER_FIELDS = new Set(['version', 'schema_version', 'base_version']);

const MONEY_NAME = /(amount|balance|price|fee|total|money|decimal|cost)/i;

interface DeclaredField {
  file: string;
  name: string;
  type: string;
  decorators: string;
}

function declaredFields(file: string): DeclaredField[] {
  const source = readFileSync(join(REPO, file), 'utf8');
  const fields: DeclaredField[] = [];
  const property = /^\s*([a-zA-Z_][a-zA-Z0-9_]*)[!?]:\s*([^;]+);\s*$/;
  let inClass = false;
  let pending: string[] = [];
  for (const line of source.split('\n')) {
    if (/^export class\b/.test(line)) {
      inClass = true;
      pending = [];
      continue;
    }
    if (!inClass) continue;
    const match = property.exec(line);
    if (match) {
      fields.push({
        file,
        name: match[1],
        type: match[2].trim(),
        decorators: pending.join('\n'),
      });
      pending = [];
    } else if (/^\s*$/.test(line) || /^}/.test(line)) {
      pending = [];
    } else {
      pending.push(line);
    }
  }
  return fields;
}

const fields = DTO_FILES.flatMap(declaredFields);

describe('FR-016 Decimal-string wire contract for feature-14 DTOs', () => {
  it('finds the declared DTO fields it checks', () => {
    expect(fields.length).toBeGreaterThan(20);
  });

  it('no Decimal or money field is typed as a number', () => {
    const offenders = fields.filter(
      (f) =>
        // `(typeof X)[number]` is an index access over a string tuple, not a number.
        /\bnumber\b/.test(f.type.replace(/\[number\]/g, '')) &&
        !INTEGER_FIELDS.has(f.name),
    );
    expect(offenders.map((f) => `${f.file}:${f.name}`)).toEqual([]);
  });

  it('every money-named field is a string with a decimal pattern', () => {
    const money = fields.filter((f) => MONEY_NAME.test(f.name));
    for (const f of money) {
      expect(f.type).toMatch(/^string\b/);
      expect(f.decorators).toMatch(/type:\s*['"]string['"]|type:\s*String/);
      expect(f.decorators).toMatch(/pattern/);
    }
  });

  it('no Swagger decorator projects a Decimal as a number', () => {
    for (const f of fields) {
      if (/decimal/i.test(f.decorators)) {
        expect(f.decorators).not.toMatch(/type:\s*(['"]number['"]|Number)/);
      }
    }
  });

  it('every declared DTO field carries a Swagger property decorator', () => {
    const undecorated = fields.filter(
      (f) => !/@ApiProperty(Optional)?\(/.test(f.decorators),
    );
    expect(undecorated.map((f) => `${f.file}:${f.name}`)).toEqual([]);
  });
});

describe('FR-016 clients never convert a Decimal amount through a float', () => {
  const clients: Array<[string, RegExp]> = [
    ['apps/portal/src/lib/api/platform-tenant-lifecycle.ts', /parseFloat\(|Number\(|\+\s*\w+\.amount/],
    ['apps/portal/src/lib/api/enrolment-exit.ts', /parseFloat\(|Number\(|\+\s*\w+\.amount/],
    ['apps/flutter/lib/core/domain_persistence/exact_money.dart', /double\.parse|num\.parse|\.toDouble\(\)|double\.tryParse/],
  ];

  it.each(clients)('%s', (file, forbidden) => {
    const source = readFileSync(join(REPO, file), 'utf8');
    expect(source).not.toMatch(forbidden);
  });
});
