import {
  ConflictException,
  ForbiddenException,
  HttpException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { COURSE_DRAFT_REFUSALS } from './university-course-draft.helper';
import { CATALOGUE_PUBLICATION_REFUSALS } from './university-catalogue-publication.helper';
import { OFFERING_PUBLISH_REFUSALS } from './university-offering-publication.helper';
import { REGISTRATION_DRAFT_REFUSALS } from './university-registration-draft.helper';

/**
 * Every pure-helper refusal reason maps to one stable HTTP answer with a
 * machine-readable code; no reason falls through to a generic 500.
 */
const maps: Array<[string, Record<string, () => HttpException>]> = [
  ['course draft', COURSE_DRAFT_REFUSALS],
  ['catalogue publication', CATALOGUE_PUBLICATION_REFUSALS],
  ['offering publication', OFFERING_PUBLISH_REFUSALS],
  ['registration draft', REGISTRATION_DRAFT_REFUSALS],
];
const ALLOWED = [403, 409, 422];

describe('tertiary refusal maps', () => {
  it.each(maps)(
    '%s: every reason yields a 4xx with a distinct code',
    (_n, map) => {
      const codes = new Set<string>();
      for (const [reason, make] of Object.entries(map)) {
        const error = make();
        expect(error).toBeInstanceOf(HttpException);
        expect(ALLOWED).toContain(error.getStatus());
        const body = error.getResponse() as { code?: string };
        expect(typeof body.code).toBe('string');
        expect(codes.has(body.code as string)).toBe(false);
        codes.add(body.code as string);
        expect(reason.length).toBeGreaterThan(0);
      }
      expect(codes.size).toBe(Object.keys(map).length);
    },
  );

  it('maps the named reasons to their documented codes and statuses', () => {
    const duplicate = COURSE_DRAFT_REFUSALS.duplicate_identity();
    expect(duplicate).toBeInstanceOf(ConflictException);
    expect(duplicate.getResponse()).toMatchObject({
      code: 'COURSE_IDENTITY_DUPLICATE',
    });
    const wrongLeaf = CATALOGUE_PUBLICATION_REFUSALS.wrong_leaf();
    expect(wrongLeaf).toBeInstanceOf(UnprocessableEntityException);
    expect(wrongLeaf.getResponse()).toMatchObject({
      code: 'CATALOGUE_ITEM_WRONG_LEAF',
    });
    const noAuthority = OFFERING_PUBLISH_REFUSALS.publish_authority_missing();
    expect(noAuthority).toBeInstanceOf(ForbiddenException);
    expect(noAuthority.getResponse()).toMatchObject({
      code: 'OFFERING_PUBLISH_AUTHORITY_REFUSED',
    });
    const wrongLearner = REGISTRATION_DRAFT_REFUSALS.wrong_learner_or_school();
    expect(wrongLearner).toBeInstanceOf(ForbiddenException);
    expect(wrongLearner.getResponse()).toMatchObject({
      code: 'DRAFT_WRONG_LEARNER_OR_SCHOOL',
    });
  });
});
