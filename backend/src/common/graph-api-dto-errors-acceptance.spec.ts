import { API_DTO_ERRORS_COLLECTION_MAX } from './validation/api-dto-errors.constants';
import { ValidationPipe } from '@nestjs/common';
import { BRIGHTPATH_VALIDATION_PIPE_OPTIONS } from './validation/brightpath-validation.pipe';
import { BrightPathValidationPipe } from './validation/brightpath-validation.pipe';
import {
  ApiDtoErrorsFixtureCreateDto,
  ApiDtoErrorsFixtureUnboundedDto,
} from './validation/hostile-payload.spec-helper';
import { isAuthorityFieldName } from './validation/authority-field-denylist';

/**
 * BPB-API-DTO-ERRORS D5 acceptance. The same hostile suite is run against the
 * REAL pipe (every case rejected) and against deliberately MUTATED pipes/DTOs
 * (forbidNonWhitelisted off, whitelist off, collection bound removed): each
 * mutation lets at least one hostile case through, so deleting any of the
 * three controls fails this case and the assertions cannot pass vacuously.
 */
interface HostileCase {
  name: string;
  metatype: new () => object;
  body: Record<string, unknown>;
}

const valid = { title: 'Plan', items: [{ name: 'Maths' }] };
const oversize = Array.from(
  { length: API_DTO_ERRORS_COLLECTION_MAX + 1 },
  () => ({
    name: 'x',
  }),
);

const HOSTILE_SUITE: HostileCase[] = [
  {
    name: 'unknown nested field',
    metatype: ApiDtoErrorsFixtureCreateDto,
    body: { ...valid, items: [{ name: 'Maths', hidden: 1 }] },
  },
  {
    name: 'unknown top-level field',
    metatype: ApiDtoErrorsFixtureCreateDto,
    body: { ...valid, surprise: true },
  },
  {
    name: 'authority field equal to caller own value',
    metatype: ApiDtoErrorsFixtureCreateDto,
    body: { ...valid, tenant_id: 'own-tenant', role: 'owner' },
  },
  {
    name: 'oversized collection',
    metatype: ApiDtoErrorsFixtureUnboundedDto,
    body: { title: 'a', items: oversize },
  },
];

async function accepted(
  pipe: ValidationPipe,
  suite: HostileCase[],
): Promise<string[]> {
  const out: string[] = [];
  for (const hostile of suite) {
    const outcome = await pipe
      .transform(hostile.body, { type: 'body', metatype: hostile.metatype })
      .then(() => 'accepted')
      .catch(() => 'rejected');
    if (outcome === 'accepted') out.push(hostile.name);
  }
  return out;
}

function mutated(
  overrides: Partial<typeof BRIGHTPATH_VALIDATION_PIPE_OPTIONS>,
): ValidationPipe {
  return new ValidationPipe({
    ...BRIGHTPATH_VALIDATION_PIPE_OPTIONS,
    ...overrides,
  });
}

describe('BPB-API-DTO-ERRORS acceptance', () => {
  it('BP-BLUEPRINT-0387-AC-001 mutating forbidNonWhitelisted, an ArrayMaxSize or an authority-field rejection fails this case', async () => {
    const real = new BrightPathValidationPipe();
    // Oversize: the real DTO is bounded; its mutated twin is not.
    const realSuite = HOSTILE_SUITE.map((hostile) =>
      hostile.metatype === ApiDtoErrorsFixtureUnboundedDto
        ? { ...hostile, metatype: ApiDtoErrorsFixtureCreateDto }
        : hostile,
    );
    expect(await accepted(real, realSuite)).toEqual([]);

    // Mutation 1: forbidNonWhitelisted removed -> unknown fields stripped silently.
    const noForbid = await accepted(
      mutated({ forbidNonWhitelisted: false }),
      realSuite,
    );
    expect(noForbid).toEqual(
      expect.arrayContaining([
        'unknown nested field',
        'unknown top-level field',
      ]),
    );

    // Mutation 2: authority-field rejection removed (whitelist off) -> accepted.
    const noWhitelist = await accepted(
      mutated({ whitelist: false, forbidNonWhitelisted: false }),
      realSuite,
    );
    expect(noWhitelist).toContain('authority field equal to caller own value');

    // Mutation 3: the ArrayMaxSize decorator removed -> oversize accepted.
    expect(await accepted(real, HOSTILE_SUITE)).toEqual([
      'oversized collection',
    ]);

    // The authority denylist itself still names every field the spec lists.
    for (const name of ['tenant_id', 'role', 'created_by', 'organization_id']) {
      expect(isAuthorityFieldName(name)).toBe(true);
    }
  });
});
