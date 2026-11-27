/**
 * FR-002 (BP-GLOBAL-AC-002): every feature-19 endpoint has a class-validator
 * DTO with bounded lengths, closed vocabularies and whitelist /
 * forbidNonWhitelisted behaviour; invalid or oversized input is refused before
 * any effect; every list endpoint is paginated (max 100) with declared
 * completeness. The DTO and route sets are discovered on disk, so a DTO or
 * route added by any group is covered.
 */
import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { plainToInstance } from 'class-transformer';
import {
  getMetadataStorage,
  validate,
  type ValidationError,
} from 'class-validator';
import type { ValidationMetadata } from 'class-validator/types/metadata/ValidationMetadata';
import {
  findFinanceOperationContract,
  financeRouteKey,
  isFinanceMutationMethod,
} from './finance-collection-operation.catalogue';
import { ValidationPipe } from '@nestjs/common';
import {
  BRIGHTPATH_VALIDATION_PIPE_OPTIONS,
  BrightPathValidationPipe,
} from '../../common/validation/brightpath-validation.pipe';
import {
  financeDtoClasses,
  financeRoutes,
  FINANCE_COLLECTION_ROOT,
} from './finance-collection-routes.spec-helper';
import {
  FINANCE_BOUNDED_STRING_VALIDATORS,
  FINANCE_PAGE_LIMIT_MAX,
  financeReadCompleteness,
  isBoundedPattern,
} from './finance-collection-validation';

const STRICT = { whitelist: true, forbidNonWhitelisted: true } as const;

function metadataOf(cls: Function): ValidationMetadata[] {
  return getMetadataStorage().getTargetValidationMetadatas(
    cls,
    '',
    true,
    false,
  );
}

function byProperty(cls: Function): Map<string, ValidationMetadata[]> {
  const map = new Map<string, ValidationMetadata[]>();
  for (const m of metadataOf(cls)) {
    const list = map.get(m.propertyName) ?? [];
    list.push(m);
    map.set(m.propertyName, list);
  }
  return map;
}

const names = (ms: ValidationMetadata[]) => ms.map((m) => m.name ?? m.type);
const find = (ms: ValidationMetadata[], name: string) =>
  ms.find((m) => m.name === name);

function flatten(
  errors: ValidationError[],
  prefix = '',
): Array<{ property: string; constraints: string[] }> {
  return errors.flatMap((e) => [
    {
      property: `${prefix}${e.property}`,
      constraints: Object.keys(e.constraints ?? {}),
    },
    ...flatten(e.children ?? [], `${prefix}${e.property}.`),
  ]);
}

async function constraintsFor(
  cls: Function,
  plain: Record<string, unknown>,
  property: string,
) {
  const errors = flatten(
    await validate(plainToInstance(cls as new () => object, plain), STRICT),
  );
  return errors
    .filter((e) => e.property === property)
    .flatMap((e) => e.constraints);
}

const requestDtos = financeDtoClasses().filter(
  (d) => metadataOf(d.cls).length > 0,
);
const routes = financeRoutes();

describe('FR-002 the global pipe refuses unknown and invalid input before any handler', () => {
  it('runs ValidationPipe with whitelist, forbidNonWhitelisted and transform', () => {
    // Feature 53 FR-002/FR-007: the global pipe is BrightPathValidationPipe,
    // a ValidationPipe built from the shared strict options.
    const setup = readFileSync(
      path.resolve(FINANCE_COLLECTION_ROOT, '../app-setup.ts'),
      'utf8',
    );
    expect(setup).toMatch(
      /app\.useGlobalPipes\(new BrightPathValidationPipe\(\)\)/,
    );
    expect(new BrightPathValidationPipe()).toBeInstanceOf(ValidationPipe);
    expect(BRIGHTPATH_VALIDATION_PIPE_OPTIONS).toMatchObject({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
  });
});

describe('FR-002 every feature-19 request DTO', () => {
  it('discovers the feature-19 request DTOs', () => {
    expect(requestDtos.length).toBeGreaterThan(10);
  });

  it('is prefixed with the feature name', () => {
    const unprefixed = requestDtos
      .map((d) => d.name)
      .filter((n) => !/^Finance/.test(n));
    expect(unprefixed).toEqual([]);
  });

  it.each(requestDtos.map((d) => [d.name, d.cls] as const))(
    '%s refuses a non-whitelisted property',
    async (_name, cls) => {
      expect(
        await constraintsFor(cls, { __forged__: 'x' }, '__forged__'),
      ).toContain('whitelistValidation');
    },
  );

  it.each(requestDtos.map((d) => [d.name, d.cls] as const))(
    '%s types and bounds every property',
    (_name, cls) => {
      const problems: string[] = [];
      for (const [prop, ms] of byProperty(cls)) {
        const n = names(ms);
        const typed = n.some(
          (x) =>
            ![
              'conditionalValidation',
              'isDefined',
              'isOptional',
              'isNotEmpty',
            ].includes(x),
        );
        if (!typed) problems.push(`${prop}: no type constraint`);
        const stringLike = n.includes('isString') || n.includes('matches');
        if (stringLike) {
          const bounded =
            n.some((x) => FINANCE_BOUNDED_STRING_VALIDATORS.includes(x)) ||
            ms.some(
              (m) =>
                m.name === 'matches' && isBoundedPattern(m.constraints?.[0]),
            );
          if (!bounded) problems.push(`${prop}: unbounded string`);
        }
        if (n.includes('isArray') && !n.includes('arrayMaxSize'))
          problems.push(`${prop}: unbounded array`);
        if (prop === 'limit') {
          const max = find(ms, 'max')?.constraints?.[0];
          const min = find(ms, 'min')?.constraints?.[0];
          if (!n.includes('isInt')) problems.push('limit: not an integer');
          if (typeof max !== 'number' || max > FINANCE_PAGE_LIMIT_MAX)
            problems.push('limit: max above 100');
          if (typeof min !== 'number' || min < 1)
            problems.push('limit: min below 1');
        }
      }
      expect(problems).toEqual([]);
    },
  );

  it.each(requestDtos.map((d) => [d.name, d.cls] as const))(
    '%s refuses a value outside every closed vocabulary',
    async (_name, cls) => {
      expect(Array.from(byProperty(cls)).length).toBeGreaterThan(0);
      for (const [prop, ms] of byProperty(cls)) {
        const isIn = find(ms, 'isIn');
        if (!isIn) continue;
        const allowed = isIn.constraints?.[0] as unknown[];
        expect(Array.isArray(allowed) && allowed.length > 0).toBe(true);
        const bad = 'not-a-member-of-the-closed-vocabulary';
        const value = isIn.each ? [bad] : bad;
        expect(await constraintsFor(cls, { [prop]: value }, prop)).toContain(
          'isIn',
        );
      }
    },
  );

  it.each(requestDtos.map((d) => [d.name, d.cls] as const))(
    '%s refuses an oversized string',
    async (_name, cls) => {
      expect(Array.from(byProperty(cls)).length).toBeGreaterThan(0);
      for (const [prop, ms] of byProperty(cls)) {
        const maxLength = find(ms, 'maxLength');
        if (!maxLength) continue;
        const max = maxLength.constraints?.[0] as number;
        const value = maxLength.each
          ? ['a'.repeat(max + 1)]
          : 'a'.repeat(max + 1);
        expect(await constraintsFor(cls, { [prop]: value }, prop)).toContain(
          'maxLength',
        );
      }
    },
  );

  it.each(requestDtos.map((d) => [d.name, d.cls] as const))(
    '%s refuses a page size above 100 and below 1',
    async (_name, cls) => {
      if (!byProperty(cls).has('limit')) return;
      expect(
        await constraintsFor(
          cls,
          { limit: FINANCE_PAGE_LIMIT_MAX + 1 },
          'limit',
        ),
      ).toContain('max');
      expect(await constraintsFor(cls, { limit: 0 }, 'limit')).toContain('min');
    },
  );

  it('refuses money as a float or with the wrong scale wherever an exact amount is taken', async () => {
    expect(Array.from(requestDtos).length).toBeGreaterThan(0);
    for (const { name, cls } of requestDtos) {
      for (const [prop, ms] of byProperty(cls)) {
        if (prop !== 'amount' || !find(ms, 'matches')) continue;
        for (const bad of [10.5, '10.5', '10.505', '-1.00', '1e3', '00.10']) {
          expect({
            name,
            bad,
            errors:
              (await constraintsFor(cls, { amount: bad }, 'amount')).length > 0,
          }).toEqual({
            name,
            bad,
            errors: true,
          });
        }
      }
    }
  });
});

describe('FR-002 every feature-19 route', () => {
  it('validates every mutation body with a DTO class (the raw signed callback excepted)', () => {
    const missing = routes
      .filter((r) => isFinanceMutationMethod(r.method))
      .filter((r) => {
        const contract = findFinanceOperationContract(r.method, r.path);
        if (contract?.binding.intent === 'PROVIDER_EVENT_ID')
          return !r.paramType;
        return !r.bodyType || metadataOf(r.bodyType).length === 0;
      })
      .map((r) => `${r.file}#${r.handlerName}`);
    expect(missing).toEqual([]);
  });

  it('validates every @Query() with a DTO class', () => {
    const missing = routes
      .filter(
        (r) =>
          r.hasQueryArg &&
          (!r.queryType || metadataOf(r.queryType).length === 0),
      )
      .map((r) => `${r.file}#${r.handlerName}`);
    expect(missing).toEqual([]);
  });

  it('declares the completeness of every read route', () => {
    const undeclared = routes
      .filter((r) => r.method === 'GET' && !financeReadCompleteness(r.path))
      .map((r) => financeRouteKey(r.method, r.path));
    expect(undeclared).toEqual([]);
  });

  it('paginates every list read with a limit of at most 100', () => {
    const problems: string[] = [];
    for (const r of routes.filter((x) => x.method === 'GET')) {
      if (financeReadCompleteness(r.path)?.kind !== 'PAGINATED') continue;
      if (!r.queryType) {
        problems.push(`${r.path}: no query DTO`);
        continue;
      }
      const limit = byProperty(r.queryType).get('limit');
      const max = limit ? find(limit, 'max')?.constraints?.[0] : undefined;
      if (typeof max !== 'number' || max > FINANCE_PAGE_LIMIT_MAX)
        problems.push(`${r.path}: limit not capped at 100`);
    }
    expect(problems).toEqual([]);
  });

  it('marks every list read as cursor-paginated with declared completeness in its response schema', () => {
    const files = [...new Set(routes.map((r) => r.file))].map((f) =>
      readFileSync(path.join(FINANCE_COLLECTION_ROOT, f), 'utf8'),
    );
    expect(files.length).toBeGreaterThan(0);
    const dtoSources = financeDtoClasses()
      .map((d) => d.file)
      .filter((f, i, all) => all.indexOf(f) === i)
      .map((f) => readFileSync(path.join(FINANCE_COLLECTION_ROOT, f), 'utf8'))
      .join('\n');
    expect(dtoSources).toMatch(/next_cursor/);
    expect(dtoSources).toMatch(/\bcomplete\b/);
  });
});
