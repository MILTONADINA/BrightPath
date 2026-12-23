import {
  CanActivate,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';

/**
 * J090 / decision page Q2: neither legacy clinical rows nor a catering role
 * establish a lawful dietary projection. Keep the HTTP boundary closed until
 * the minimum fields, purpose and audience are accepted; do not copy records.
 */
@Injectable()
export class BoardingDietaryProjectionUnavailableGuard implements CanActivate {
  canActivate(): never {
    throw new ServiceUnavailableException({
      code: 'BOARDING_DIETARY_PROJECTION_NOT_AVAILABLE',
      message:
        'Dietary requirements are not available until the lawful projection and audience are approved.',
    });
  }
}

/**
 * J088/J104 / decision page Q1 / feature-06 excludes tertiary accommodation.
 * Existing inventory is retained, not treated as accepted product authority.
 * This guard deliberately has no role, environment or populated-store bypass.
 */
@Injectable()
export class BoardingTertiaryAccommodationUnavailableGuard implements CanActivate {
  canActivate(): never {
    throw new ServiceUnavailableException({
      code: 'BOARDING_TERTIARY_ACCOMMODATION_NOT_AVAILABLE',
      message:
        'Tertiary accommodation is not available until its product scope is approved.',
    });
  }
}
