import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * FR-003 / OWNER-FILE-001: files are disabled in the first-school release profile, so
 * every file-format code path stays dormant. The profile is a value injected at the edge:
 * a test profile may switch file purposes on, the shipped default never does.
 */
export interface LmsAssignmentFileProfile {
  filePurposesEnabled: boolean;
}

export const LMS_ASSIGNMENT_FILE_PROFILE = Symbol(
  'LMS_ASSIGNMENT_FILE_PROFILE',
);

export const LMS_FILE_PROFILE_DISABLED: LmsAssignmentFileProfile = {
  filePurposesEnabled: false,
};

/** The single registered disabled-operation response, before any domain read. */
export function assertFilePurposesEnabled(
  profile: LmsAssignmentFileProfile = LMS_FILE_PROFILE_DISABLED,
): void {
  if (!profile.filePurposesEnabled) {
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This operation is not available in this release.',
    );
  }
}
