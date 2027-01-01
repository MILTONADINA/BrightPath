import type { PipeTransform } from '@nestjs/common';
import { applyDecorators, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  StoredSchoolCapability,
  StoredSchoolCapabilityGuard,
} from '../auth/role-grants/stored-school-capability.guard';
import { DomainException, ErrorCode } from '../common/errors';

/** Route throttles and the path-code check of `CountryProfilesController` (moved verbatim). */
export const VALIDATE_LIMIT = { long: { limit: 60, ttl: 60_000 } };
export const WRITE_LIMIT = { long: { limit: 10, ttl: 60_000 } };

export function countryCode(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) {
    throw new DomainException(
      ErrorCode.COUNTRY_PROFILE_NOT_FOUND,
      'Country profile not found.',
    );
  }
  return code;
}

/** A school write: the stored named capability at the school, then the limit. */
export const SchoolWrite = (capability: string) =>
  applyDecorators(
    UseGuards(StoredSchoolCapabilityGuard),
    StoredSchoolCapability(capability),
    Throttle(WRITE_LIMIT),
  );

/** The `:code` path segment, refused at the boundary. */
export const COUNTRY_CODE_PIPE: PipeTransform<string, string> = {
  transform: countryCode,
};
