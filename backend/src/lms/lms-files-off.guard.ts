import {
  applyDecorators,
  CanActivate,
  Injectable,
  Logger,
  UseGuards,
} from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * The single registered disabled-operation response for LMS material files.
 * Thrown by the guard and, defensively, by any handler body behind it.
 */
export function lmsFilesDisabledError(): DomainException {
  return new DomainException(
    ErrorCode.RELEASE_OPERATION_DISABLED,
    'This operation is not available.',
  );
}

/**
 * FR-008 / FR-009 / US-66.5 (feature 66 API Requirements): `materials/upload`,
 * `materials/:id/download` and `materials/:id/file` are disabled in release 1
 * (files off). No owner decision enables material files, so this guard denies
 * unconditionally: there is no profile, env or tenant switch. It never reads
 * the request, so it runs before any material read, storage call or multipart
 * parse (FileInterceptor runs only after every guard admits the request).
 */
@Injectable()
export class LmsFilesOffGuard implements CanActivate {
  private readonly logger = new Logger(LmsFilesOffGuard.name);

  canActivate(): boolean {
    this.logger.warn('lms material files denied: files off in release 1');
    throw lmsFilesDisabledError();
  }
}

/** Route decorator: files-off guard plus its documented 404 response. */
export const LmsFilesDisabled = () =>
  applyDecorators(
    UseGuards(LmsFilesOffGuard),
    ApiResponse({
      status: 404,
      description:
        'RELEASE.OPERATION.DISABLED: material files are off in release 1',
    }),
  );
