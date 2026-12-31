import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { canonicalJson } from '../attendance/attendance-intent.helper';

export function conflict(): never {
  throw new DomainException(
    ErrorCode.TERTIARY_ATTENDANCE_VERSION_CONFLICT,
    'Version conflict: reload and re-apply',
  );
}

export function notFound(): never {
  throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found');
}

export function same(left: unknown, right: unknown): boolean {
  return canonicalJson(left) === canonicalJson(right);
}
