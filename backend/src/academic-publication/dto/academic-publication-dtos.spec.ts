import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import * as bulk from './academic-publication-bulk.dto';
import * as read from './academic-publication-grade-read.dto';
import * as submit from './academic-publication-grade-submit.dto';
import * as draft from './academic-publication-grade-draft.dto';
import * as queue from './academic-publication-review-queue.dto';

const modules: Record<string, Record<string, unknown>> = {
  bulk,
  read,
  submit,
  draft,
  queue,
};

const swaggerProps = (cls: { prototype: object }): string[] =>
  (Reflect.getMetadata('swagger/apiModelPropertiesArray', cls.prototype) ??
    []) as string[];

describe('academic publication DTO modules', () => {
  for (const [name, mod] of Object.entries(modules)) {
    for (const [exp, value] of Object.entries(mod)) {
      if (typeof value !== 'function') continue;
      it(`${name}.${exp} instantiates and publishes OpenAPI properties`, () => {
        const cls = value as new () => object;
        expect(new cls()).toBeInstanceOf(cls);
        expect(swaggerProps(cls).length).toBeGreaterThan(0);
      });
    }
  }
});

describe('AcademicPublicationReviewQueueQueryDto validation', () => {
  const make = (o: object) =>
    plainToInstance(queue.AcademicPublicationReviewQueueQueryDto, o);
  const A = '8f14e45f-ceea-467f-a0e6-3b9b5f1f5a11';

  it('accepts a minimal and a full query, coercing limit', async () => {
    expect(await validate(make({ assessment_id: A }))).toHaveLength(0);
    const full = make({ assessment_id: A, cursor: A, limit: '25' });
    expect(full.limit).toBe(25);
    expect(await validate(full)).toHaveLength(0);
  });

  it('rejects a bad assessment id, cursor and out-of-range limits', async () => {
    const props = async (o: object) =>
      (await validate(make(o))).map((e) => e.property).sort();
    expect(await props({ assessment_id: 'x' })).toEqual(['assessment_id']);
    expect(await props({ assessment_id: A, cursor: 'x' })).toEqual(['cursor']);
    expect(await props({ assessment_id: A, limit: 0 })).toEqual(['limit']);
    expect(await props({ assessment_id: A, limit: 101 })).toEqual(['limit']);
    expect(await props({ assessment_id: A, limit: 1.5 })).toEqual(['limit']);
  });
});

describe('nested and conditional DTO validation', () => {
  const U = '8f14e45f-ceea-467f-a0e6-3b9b5f1f5a11';
  const V = '9f14e45f-ceea-467f-a0e6-3b9b5f1f5a12';
  const errs = async <T extends object>(cls: new () => T, o: object) =>
    (await validate(plainToInstance(cls, o))).map((e) => e.property).sort();

  it('bulk preview validates each nested entry and allows a null value', async () => {
    const C = bulk.AcademicPublicationBulkDraftPreviewDto;
    expect(
      await errs(C, {
        entries: [
          { learner_id: U, value: null },
          { learner_id: V, value: '12.5' },
        ],
      }),
    ).toEqual([]);
    expect(await errs(C, { entries: [] })).toEqual(['entries']);
    expect(
      await errs(C, { entries: [{ learner_id: U, value: 'abc' }] }),
    ).toEqual(['entries']);
    expect(
      await errs(C, { entries: [{ learner_id: 'x', value: '1' }] }),
    ).toEqual(['entries']);
    const inst = plainToInstance(C, {
      entries: [{ learner_id: U, value: null }],
    });
    expect(inst.entries[0]).toBeInstanceOf(
      bulk.AcademicPublicationBulkDraftEntryDto,
    );
  });

  it('draft save treats null as not entered but rejects non-decimal strings', async () => {
    const C = draft.AcademicPublicationSaveGradeDraftDto;
    const base = { intent_id: U, drafted_max_value: '100' };
    expect(await errs(C, { ...base, value: null })).toEqual([]);
    expect(await errs(C, { ...base, value: '42.5' })).toEqual([]);
    expect(await errs(C, { ...base, value: '1e5' })).toEqual(['value']);
    expect(await errs(C, { ...base, value: 5 })).toEqual(['value']);
  });

  it('submit validates nested base versions', async () => {
    const C = submit.AcademicPublicationSubmitGradesDto;
    const ok = {
      intent_id: U,
      assessment_id: V,
      base_versions: [{ learner_id: U, version: 1 }],
    };
    expect(await errs(C, ok)).toEqual([]);
    expect(await errs(C, { ...ok, base_versions: [] })).toEqual([
      'base_versions',
    ]);
    expect(
      await errs(C, { ...ok, base_versions: [{ learner_id: U, version: 0 }] }),
    ).toEqual(['base_versions']);
    expect(plainToInstance(C, ok).base_versions[0]).toBeInstanceOf(
      submit.AcademicPublicationLearnerBaseVersionDto,
    );
  });

  it('read queries coerce numeric strings and bound them', async () => {
    const H = read.AcademicPublicationHistoryQueryDto;
    const P = read.AcademicPublicationPublishedQueryDto;
    expect(
      await errs(H, { assessment_id: U, before_version: '5', limit: '10' }),
    ).toEqual([]);
    expect(
      plainToInstance(H, { assessment_id: U, before_version: '5' })
        .before_version,
    ).toBe(5);
    expect(await errs(H, { assessment_id: U, before_version: 0 })).toEqual([
      'before_version',
    ]);
    expect(await errs(H, { assessment_id: U, limit: 101 })).toEqual(['limit']);
    expect(
      await errs(P, { assessment_id: U, cursor: U, limit: '100' }),
    ).toEqual([]);
    expect(await errs(P, { assessment_id: U, cursor: 'x' })).toEqual([
      'cursor',
    ]);
    expect(await errs(P, { assessment_id: U, limit: 0 })).toEqual(['limit']);
  });
});
