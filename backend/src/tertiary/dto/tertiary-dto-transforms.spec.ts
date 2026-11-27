import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { TertiaryWaitlistPositionListQueryDto } from './tertiary-admission-read.dto';
import {
  TertiaryEvidenceRefDto,
  TertiarySubmitApplicationDto,
} from './tertiary-admission.dto';
import { TertiaryPageQueryDto } from './tertiary-base.dto';
import { TertiaryPublishCeremonyDto } from './tertiary-graduation.dto';
import { TertiaryPublishOfferingDto } from './tertiary-programme.dto';
import {
  TertiaryClassifyAwardDto,
  TertiaryCourseResultDto,
} from './tertiary-progression.dto';

/**
 * Query strings and JSON bodies arrive as strings and plain objects; the DTO
 * transforms coerce them before validation exactly as the global
 * ValidationPipe (transform: true) does, and bad values are still refused.
 */
const SCHOOL = '22222222-2222-4222-8222-222222222222';

function check<T extends object>(
  cls: new () => T,
  plain: Record<string, unknown>,
) {
  const dto = plainToInstance(cls, plain);
  const errors = validateSync(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return { dto, failed: errors.map((e) => e.property) };
}

describe('tertiary DTO coercion', () => {
  it('page limit: numeric string coerced, bounds enforced', () => {
    const ok = check(TertiaryPageQueryDto, {
      organization_id: SCHOOL,
      limit: '30',
    });
    expect(ok.dto.limit).toBe(30);
    expect(ok.failed).toEqual([]);
    expect(
      check(TertiaryPageQueryDto, { organization_id: SCHOOL, limit: '101' })
        .failed,
    ).toEqual(['limit']);
    expect(
      check(TertiaryPageQueryDto, { organization_id: 'x' }).failed,
    ).toEqual(['organization_id']);
  });

  it('waitlist query: limit and after_rank coerced', () => {
    const ok = check(TertiaryWaitlistPositionListQueryDto, {
      organization_id: SCHOOL,
      limit: '5',
      after_rank: '0',
    });
    expect(ok.dto).toMatchObject({ limit: 5, after_rank: 0 });
    expect(ok.failed).toEqual([]);
    expect(
      check(TertiaryWaitlistPositionListQueryDto, {
        organization_id: SCHOOL,
        after_rank: '-1',
      }).failed,
    ).toEqual(['after_rank']);
  });

  it('application evidence is validated as nested refs', () => {
    const plain = {
      organization_id: SCHOOL,
      intent_id: 'intent-1',
      offering_id: SCHOOL,
      applicant_ref: 'A-1',
      evidence: [
        {
          evidence_id: 'E1',
          kind: 'transcript',
          sha256: 'a'.repeat(64),
          fields: {},
        },
      ],
    };
    const ok = check(TertiarySubmitApplicationDto, plain);
    expect(ok.dto.evidence[0]).toBeInstanceOf(TertiaryEvidenceRefDto);
    expect(ok.failed).toEqual([]);
    expect(
      check(TertiarySubmitApplicationDto, {
        ...plain,
        evidence: [
          { evidence_id: 'E1', kind: 'transcript', sha256: 'nope', fields: {} },
        ],
      }).failed,
    ).toEqual(['evidence']);
  });

  it('ceremony interval strings become dates; garbage is refused', () => {
    const plain = {
      organization_id: SCHOOL,
      intent_id: 'intent-1',
      ceremony_key: 'K',
      title: 'T',
      audience: 'cohort',
      capacity: 10,
      interval_start: '2026-06-15T10:00:00Z',
      interval_end: '2026-06-15T12:00:00Z',
    };
    const ok = check(TertiaryPublishCeremonyDto, plain);
    expect(ok.dto.interval_start).toBeInstanceOf(Date);
    expect(ok.dto.interval_end.toISOString()).toBe('2026-06-15T12:00:00.000Z');
    expect(ok.failed).toEqual([]);
    expect(
      check(TertiaryPublishCeremonyDto, {
        ...plain,
        interval_end: 'not-a-date',
      }).failed,
    ).toEqual(['interval_end']);
  });

  it('offering publication window strings become dates', () => {
    const plain = {
      organization_id: SCHOOL,
      intent_id: 'intent-1',
      programme_ref: 'P',
      title: 'T',
      audience: 'cohort',
      published_from: '2026-01-01T00:00:00Z',
      published_to: '2026-12-31T00:00:00Z',
    };
    const ok = check(TertiaryPublishOfferingDto, plain);
    expect(ok.dto.published_from).toBeInstanceOf(Date);
    expect(ok.dto.published_to).toBeInstanceOf(Date);
    expect(ok.failed).toEqual([]);
    expect(
      check(TertiaryPublishOfferingDto, { ...plain, published_to: 'x' }).failed,
    ).toEqual(['published_to']);
  });

  it('classification results are nested course results', () => {
    const plain = {
      organization_id: SCHOOL,
      intent_id: 'intent-1',
      learner_ref: 'L',
      award_ref: 'A',
      policy_version_id: SCHOOL,
      results: [{ bogus: true }],
    };
    const bad = check(TertiaryClassifyAwardDto, plain);
    expect(bad.dto.results[0]).toBeInstanceOf(TertiaryCourseResultDto);
    expect(bad.failed).toEqual(['results']);
  });
});
