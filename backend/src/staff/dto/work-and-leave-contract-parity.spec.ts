import { getMetadataStorage } from 'class-validator';
import * as D from './work-and-leave.dto';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

/**
 * One rule per defect class, applied to EVERY request DTO of the family and to
 * the shared pagination query, so a new field cannot reintroduce a gap:
 *   1. a validator cap on an array is published as `maxItems`;
 *   2. a published enum is enforced by a validator (IsEnum or IsIn);
 *   3. every free string is bounded (MaxLength) or is otherwise closed
 *      (uuid, enum, pattern, date, length-bounded).
 * The validator side is the authority; the published schema must say the same.
 */
type Meta = { propertyName: string; name?: string; constraints?: unknown[] };
type Swagger = {
  enum?: unknown;
  maxItems?: number;
  isArray?: boolean;
  type?: unknown;
};

const CLOSED_STRING = new Set([
  'maxLength',
  'isUuid',
  'isEnum',
  'isIn',
  'matches',
  'isDateString',
  'isISO8601',
  'length',
  'isUUID',
]);

function isCtor(v: unknown): v is new () => object {
  return typeof v === 'function' && !!v.prototype;
}

const targets: Array<[string, new () => object]> = [
  ...Object.entries(D).filter(
    (e): e is [string, new () => object] =>
      e[0].endsWith('Dto') &&
      isCtor(e[1]) &&
      getMetadataStorage().getTargetValidationMetadatas(e[1], '', true, false)
        .length > 0,
  ),
  ['PaginationQueryDto', PaginationQueryDto],
];

function describeProps(ctor: new () => object) {
  const metas: Meta[] = getMetadataStorage().getTargetValidationMetadatas(
    ctor,
    '',
    true,
    false,
  );
  const byProp = new Map<string, Meta[]>();
  for (const m of metas)
    byProp.set(m.propertyName, [...(byProp.get(m.propertyName) ?? []), m]);
  return [...byProp.entries()].map(([prop, ms]) => {
    const swagger = Reflect.getMetadata(
      'swagger/apiModelProperties',
      ctor.prototype,
      prop,
    ) as Swagger | undefined;
    const names = ms.map((m) => m.name ?? '');
    return { prop, ms, names, swagger };
  });
}

describe('request DTO contract parity (validator is the authority)', () => {
  it('finds the family DTOs it is meant to police', () => {
    expect(targets.length).toBeGreaterThan(25);
  });

  describe.each(targets)('%s', (_name, ctor) => {
    it('publishes maxItems wherever the validator caps an array', () => {
      for (const { prop, ms, swagger } of describeProps(ctor)) {
        const cap = ms.find((m) => m.name === 'arrayMaxSize');
        if (!cap) continue;
        expect({ prop, maxItems: swagger?.maxItems }).toEqual({
          prop,
          maxItems: cap.constraints?.[0],
        });
      }
    });

    it('enforces every published enum with a validator', () => {
      for (const { prop, names, swagger } of describeProps(ctor)) {
        if (!swagger?.enum) continue;
        expect({
          prop,
          enforced: names.some((n) => n === 'isEnum' || n === 'isIn'),
        }).toEqual({
          prop,
          enforced: true,
        });
      }
    });

    it('publishes exactly the values the enum validator accepts', () => {
      for (const { prop, ms, swagger } of describeProps(ctor)) {
        if (!Array.isArray(swagger?.enum)) continue;
        const v = ms.find((m) => m.name === 'isEnum' || m.name === 'isIn');
        const c = v?.constraints?.[0];
        const accepted = Array.isArray(c)
          ? c
          : c && typeof c === 'object'
            ? Object.values(c)
            : [];
        expect({ prop, values: [...swagger.enum].map(String).sort() }).toEqual({
          prop,
          values: accepted.map(String).sort(),
        });
      }
    });

    it('leaves no free string unbounded', () => {
      for (const { prop, names } of describeProps(ctor)) {
        if (!names.includes('isString')) continue;
        expect({
          prop,
          closed: names.some((n) => CLOSED_STRING.has(n)),
        }).toEqual({
          prop,
          closed: true,
        });
      }
    });
  });
});
