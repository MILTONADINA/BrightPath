import 'reflect-metadata';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Prisma } from '@prisma/client';
import { lastValueFrom, of } from 'rxjs';
import { ResponseInterceptor } from '../interceptors/response.interceptor';
import { RESPONSE_DTO_KEY } from './response-projection';

// INV-VERIFY-078 (gate [93]): every mapped @db.Decimal / @db.Date field is put
// through the real response path (the global ResponseInterceptor that
// CommonModule registers as APP_INTERCEPTOR, then JSON.stringify as Express
// does) and its observed JSON type/format is compared with the property
// backend/openapi.json declares. The mapping comes from the generated
// scripts/wire-contract-inventory.json; known mismatches are the shrink-only
// list in scripts/wire-contract-baseline.json. Neither the DTOs nor the schema
// are edited to make this pass.

const REPO = resolve(__dirname, '../../../..');

interface Mapping {
  model: string;
  field: string;
  kind: 'Decimal' | 'Date';
  dto: string;
  property: string;
  dtoFile: string;
  projected: boolean;
  decimalScale?: number;
}
interface Inventory {
  totals: { fields: number; mappedFields: number };
  mapped: Mapping[];
}
interface Baseline {
  inventoryFloor: number;
  mappedFloor: number;
  knownMismatches: string[];
}
interface DeclaredProperty {
  type?: string;
  format?: string;
  pattern?: string;
  oneOf?: DeclaredProperty[];
  anyOf?: DeclaredProperty[];
}

function readJson<T>(rel: string): T {
  return JSON.parse(readFileSync(join(REPO, rel), 'utf8')) as T;
}

const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const DECIMAL_STRING = /^-?\d+(\.\d+)?$/;
// Jest's process.env is a copy: assigning TZ in-process never moves the clock,
// so each zone is a child jest run started with TZ in its real environment.
const ZONE_JanOffset: Record<string, number> = {
  'America/Chicago': 360,
  'Africa/Nairobi': -180,
};
const CHILD_ENV = 'WIRE_CONTRACT_CHILD';
const DATE_INPUT = new Date(Date.UTC(2026, 2, 1)); // @db.Date arrives as UTC midnight

function declaredTypes(p: DeclaredProperty): string[] {
  const alts = p.oneOf ?? p.anyOf;
  if (alts) return alts.flatMap(declaredTypes);
  return p.type ? [p.type] : [];
}

async function throughRealResponsePath(
  m: Mapping,
  value: unknown,
): Promise<unknown> {
  const handler = function handler() {
    return undefined;
  };
  if (m.projected) {
    const mod = require(join(REPO, m.dtoFile)) as Record<string, unknown>;
    Reflect.defineMetadata(RESPONSE_DTO_KEY, mod[m.dto], handler);
  }
  const context = {
    getHandler: () => handler,
    switchToHttp: () => ({
      getRequest: () => ({ method: 'GET', headers: {} }),
      getResponse: () => ({ statusCode: 200 }),
    }),
  };
  const body = await lastValueFrom(
    new ResponseInterceptor<unknown>().intercept(context as never, {
      handle: () => of({ [m.property]: value }),
    }),
  );
  const wire = JSON.parse(JSON.stringify(body)) as {
    data: Record<string, unknown>;
  };
  return wire.data[m.property];
}

function judge(
  m: Mapping,
  declared: DeclaredProperty | undefined,
  observed: unknown,
): string[] {
  if (!declared) return ['PROPERTY_NOT_DECLARED'];
  const causes: string[] = [];
  const types = declaredTypes(declared);
  if (typeof observed !== 'string') causes.push('OBSERVED_NOT_STRING');
  if (!types.includes('string')) causes.push('DECLARED_NOT_STRING');
  if (typeof observed !== 'string') return causes;
  if (m.kind === 'Date') {
    if (declared.format === 'date-time' && ISO_INSTANT.test(observed)) {
      // Declaration and wire agree, but a calendar-date column is declared as an instant.
      causes.push('DATE_COLUMN_DECLARED_DATE_TIME');
    } else {
      if (declared.format !== 'date')
        causes.push('DATE_DECLARED_WITHOUT_FORMAT_DATE');
      if (!DATE_ONLY.test(observed)) causes.push('DATE_OBSERVED_HAS_TIME_PART');
    }
    if (!observed.startsWith('2026-03-01')) causes.push('DATE_SHIFTED');
    return causes;
  }
  if (declared.pattern && !new RegExp(declared.pattern).test(observed)) {
    causes.push('DECIMAL_PATTERN_MISMATCH');
  }
  if (
    declared.format &&
    declared.format !== 'decimal' &&
    !DECIMAL_STRING.test(observed)
  ) {
    causes.push('DECIMAL_FORMAT_MISMATCH');
  }
  return causes;
}

describe('INV-VERIFY-078 wire-contract round trip', () => {
  const inventory = readJson<Inventory>('scripts/wire-contract-inventory.json');
  const baseline = readJson<Baseline>('scripts/wire-contract-baseline.json');
  const openapi = readJson<{
    components: {
      schemas: Record<
        string,
        { properties?: Record<string, DeclaredProperty> }
      >;
    };
  }>('backend/openapi.json');

  it('declares the runtime helper imported by the real response path as a production dependency', () => {
    const manifest = readJson<{ dependencies: Record<string, string> }>(
      'backend/package.json',
    );
    const lock = readJson<{
      packages: Record<string, { dependencies?: Record<string, string> }>;
    }>('backend/package-lock.json');
    expect(manifest.dependencies.tslib).toEqual(expect.any(String));
    expect(lock.packages[''].dependencies?.tslib).toBe(
      manifest.dependencies.tslib,
    );
  });

  it('walks a non-empty, floor-respecting inventory (fails closed)', () => {
    expect(inventory.mapped.length).toBeGreaterThan(0);
    expect(inventory.totals.fields).toBeGreaterThanOrEqual(
      baseline.inventoryFloor,
    );
    expect(inventory.totals.mappedFields).toBeGreaterThanOrEqual(
      baseline.mappedFloor,
    );
  });

  it('every mapped field serializes to its declared OpenAPI type and format; mismatches equal the shrink-only baseline', async () => {
    const mismatches = new Set<string>();
    let rounds = 0;
    for (const m of inventory.mapped) {
      const declared =
        openapi.components.schemas[m.dto]?.properties?.[m.property];
      const value =
        m.kind === 'Decimal'
          ? new Prisma.Decimal(
              m.decimalScale === 0 ? '90071992547409931234' : '10.50',
            )
          : new Date(DATE_INPUT);
      const observed = await throughRealResponsePath(m, value);
      rounds += 1;
      for (const cause of judge(m, declared, observed)) {
        mismatches.add(`${m.model}.${m.field}|${m.dto}.${m.property}|${cause}`);
      }
    }
    expect(rounds).toBeGreaterThanOrEqual(inventory.mapped.length);
    const observed = [...mismatches].sort();
    if (process.env.WIRE_CONTRACT_PRINT === '1') {
      process.stdout.write(
        `WIRE_CONTRACT_MISMATCHES ${JSON.stringify(observed)}\n`,
      );
    }
    const known = [...baseline.knownMismatches].sort();
    const added = observed.filter((x) => !known.includes(x));
    const fixed = known.filter((x) => !observed.includes(x));
    expect({ added, fixed }).toEqual({ added: [], fixed: [] });
  });

  it('the run really executes in the requested zone (child runs only)', () => {
    const zone = process.env.TZ ?? '';
    if (!process.env[CHILD_ENV]) return;
    expect(Object.keys(ZONE_JanOffset)).toContain(zone);
    expect(new Date(2026, 0, 1).getTimezoneOffset()).toBe(ZONE_JanOffset[zone]);
  });

  it.each(Object.keys(ZONE_JanOffset))(
    'repeats the whole round trip with TZ=%s and gets the same mismatch set',
    (zone) => {
      if (process.env[CHILD_ENV]) return;
      const result = spawnSync(
        process.execPath,
        [
          require.resolve('jest/bin/jest'),
          '-c',
          join(REPO, 'backend/jest.repo-contract.config.js'),
          '--maxWorkers=1',
          'wire-contract-roundtrip',
        ],
        {
          cwd: join(REPO, 'backend'),
          env: { ...process.env, TZ: zone, [CHILD_ENV]: '1' },
          encoding: 'utf8',
        },
      );
      expect(`${zone} exit ${result.status}\n${result.stderr}`).toContain(
        `${zone} exit 0`,
      );
    },
    120_000,
  );
});
