import { GUARDS_METADATA } from '@nestjs/common/constants';
import {
  LmsAssignmentLegacyPathDeniedGuard,
  assertNoLegacyFileUrls,
} from './lms-assignment-journey-admission.guard';
import { AssignmentFileUploadsController } from '../assignment-file-uploads.controller';
import { LmsAssignmentJourneySubmitAttemptDto } from '../dto/lms-assignment-journey.dto';

function codeOfSync(fn: () => unknown): string | undefined {
  try {
    fn();
    return undefined;
  } catch (error) {
    return ((error as { getResponse: () => { code?: string } }).getResponse()).code;
  }
}

describe('FR-007 legacy direct paths are denied', () => {
  it('denies multipart upload into assignment and submission storage', () => {
    for (const method of ['uploadAssignmentFile', 'uploadSubmissionFile'] as const) {
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        AssignmentFileUploadsController.prototype[method],
      ) as unknown[];
      expect(guards).toContain(LmsAssignmentLegacyPathDeniedGuard);
    }
    expect(codeOfSync(() => new LmsAssignmentLegacyPathDeniedGuard().canActivate())).toBe(
      'LMS.ASSIGNMENT.LEGACY_PATH_DENIED',
    );
  });

  it('denies free-form file_urls and allows an empty list', () => {
    expect(codeOfSync(() => assertNoLegacyFileUrls(['https://x/y.pdf']))).toBe('LMS.ASSIGNMENT.LEGACY_PATH_DENIED');
    expect(() => assertNoLegacyFileUrls([])).not.toThrow();
    expect(() => assertNoLegacyFileUrls(undefined)).not.toThrow();
  });

  it('the journey attempt references opaque file ids only', () => {
    const dto = new LmsAssignmentJourneySubmitAttemptDto();
    expect('file_urls' in dto).toBe(false);
  });
});
