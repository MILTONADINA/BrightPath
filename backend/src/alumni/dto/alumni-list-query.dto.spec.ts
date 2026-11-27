import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AlumniListQueryDto } from './alumni-list-query.dto';

describe('AlumniListQueryDto', () => {
  it('accepts the maximum legitimate page size and cursor', async () => {
    const dto = plainToInstance(AlumniListQueryDto, {
      limit: '100',
      graduationYear: '2024',
      after: 'opaque-cursor-tag',
    });

    expect(await validate(dto)).toHaveLength(0);
    expect(dto.limit).toBe(100);
    expect(dto.graduationYear).toBe(2024);
  });

  it('rejects an unbounded page size', async () => {
    const dto = plainToInstance(AlumniListQueryDto, { limit: '101' });
    expect(await validate(dto)).not.toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Feature 45 Test Coverage Map, D3 contract anchors (BP-BLUEPRINT-0714/0716).
// ---------------------------------------------------------------------------
import { AlumniDirectorySearchQueryDto } from './alumni-directory-mentorship.dto';
import { filtersFromQuery } from '../alumni-directory-mentorship.helper';
import { admitLegacyAlumniListQuery } from '../alumni-legacy-directory.helper';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  activeGrantedFields,
  applyDisclosurePolicy,
  matchesDirectoryFilters,
  type FieldGrant,
} from '../../common/graph-alumni-directory-mentorship-policy-helper';

/** Mirrors app-setup.ts ValidationPipe (whitelist + forbidNonWhitelisted). */
async function pipeErrors(
  cls: new () => object,
  plain: Record<string, unknown>,
) {
  const dto = plainToInstance(cls, plain);
  const errors = await validate(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return { dto, errors };
}

describe('graph-alumni-directory-mentorship D3 contract', () => {
  it('BP-BLUEPRINT-0714-AC-001 Search never matches or counts fields without a grant', async () => {
    // No contact point or free-text term is a directory filter: each is a 400
    // for every caller, before any read (FR-002).
    for (const key of [
      'current_email',
      'current_phone',
      'email',
      'search',
      'q',
      'name',
    ]) {
      const { errors } = await pipeErrors(AlumniDirectorySearchQueryDto, {
        [key]: 'x',
      });
      expect(errors.map((e) => e.property)).toContain(key);
    }
    // The declared filters parse into exactly the policy filter vocabulary.
    const { dto, errors } = await pipeErrors(AlumniDirectorySearchQueryDto, {
      graduationYear: '2015',
      programme: 'Science',
      industry: 'Energy',
    });
    expect(errors).toHaveLength(0);
    const filters = filtersFromQuery(dto as AlumniDirectorySearchQueryDto);
    expect(filters).toEqual({
      GRADUATION_YEAR: ['2015'],
      PROGRAMME: ['Science'],
      INDUSTRY: ['Energy'],
    });

    // A's employer/location grants were removed; the caller holds year+programme.
    const PAST = new Date('2026-01-01T00:00:00Z');
    const g = (
      field: FieldGrant['field'],
      revokedAt: Date | null = null,
    ): FieldGrant => ({
      field,
      audience: 'STAFF',
      purpose: 'DIRECTORY',
      windowStart: PAST,
      windowEnd: null,
      revokedAt,
    });
    const granted = activeGrantedFields(
      [
        g('GRADUATION_YEAR'),
        g('PROGRAMME'),
        g('EMPLOYER', PAST),
        g('LOCATION_COUNTRY', PAST),
      ],
      'STAFF',
      'DIRECTORY',
      new Date('2026-11-10T00:00:00Z'),
    );
    const A = {
      GRADUATION_YEAR: '2015',
      PROGRAMME: 'Science',
      EMPLOYER: 'Acme',
      LOCATION_COUNTRY: 'GH',
      INDUSTRY: 'Energy',
    };
    expect(
      matchesDirectoryFilters(A, granted, {
        EMPLOYER: ['Acme'],
        LOCATION_COUNTRY: ['GH'],
      }),
    ).toBe(false);
    expect(
      matchesDirectoryFilters(A, granted, {
        GRADUATION_YEAR: ['2015'],
        PROGRAMME: ['science'],
      }),
    ).toBe(true);
    // the ungranted industry filter never matches, so it cannot narrow onto A.
    expect(matchesDirectoryFilters(A, granted, filters)).toBe(false);

    // The legacy record-list `search` is accepted by its DTO only so that it
    // reaches the registered disabled-operation refusal (no free-text oracle).
    const legacy = await pipeErrors(AlumniListQueryDto, { search: 'Acme' });
    expect(legacy.errors).toHaveLength(0);
    expect(() =>
      admitLegacyAlumniListQuery(legacy.dto as AlumniListQueryDto),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
  });

  it('BP-BLUEPRINT-0716-AC-001 Intersecting filters cannot reveal a protected person', async () => {
    // Intersection width is bounded: >20 values per filter and >100 rows per
    // page are rejected identically for every caller (FR-004 abuse controls).
    const tooMany = Array.from({ length: 21 }, (_, i) => `v${i}`).join(',');
    expect(
      (await pipeErrors(AlumniDirectorySearchQueryDto, { employer: tooMany }))
        .errors,
    ).not.toHaveLength(0);
    expect(
      (await pipeErrors(AlumniDirectorySearchQueryDto, { limit: '101' }))
        .errors,
    ).not.toHaveLength(0);
    expect(
      (
        await pipeErrors(AlumniDirectorySearchQueryDto, {
          employer: 'x'.repeat(121),
        })
      ).errors,
    ).not.toHaveLength(0);
    // Order and repetition of an intersection parse to the same filter set.
    const a = await pipeErrors(AlumniDirectorySearchQueryDto, {
      employer: 'Acme,Beta',
      locationCountry: 'GH',
    });
    const b = await pipeErrors(AlumniDirectorySearchQueryDto, {
      locationCountry: ['GH'],
      employer: ['Acme', 'Beta'],
    });
    expect(filtersFromQuery(a.dto as AlumniDirectorySearchQueryDto)).toEqual(
      filtersFromQuery(b.dto as AlumniDirectorySearchQueryDto),
    );
    // A below-threshold intersection reports exactly like a no-match.
    const policy = { minCohort: 10, mode: 'DENY' as const };
    expect(applyDisclosurePolicy(1, policy)).toEqual(
      applyDisclosurePolicy(0, policy),
    );
    expect(applyDisclosurePolicy(9, policy)).toEqual({
      disclosed: false,
      count: null,
    });
    // The legacy list carries no intersectable discovery filter beyond its
    // record-management cohort year: an unknown key is a 400, not a match.
    const legacy = await pipeErrors(AlumniListQueryDto, {
      employer: 'Acme',
      locationCountry: 'GH',
    });
    expect(legacy.errors.map((e) => e.property).sort()).toEqual([
      'employer',
      'locationCountry',
    ]);
  });
});
