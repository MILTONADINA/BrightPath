import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { buildValidationFailure } from '../common/validation/validation-failure';

/**
 * For a read that takes no query (feature 53 FR-002 and FR-004): any key is
 * refused with the validation pipe's own envelope, so naming a school is
 * refused as an authority field and never silently ignored. There is nothing
 * to bind to a DTO, and no value is read or echoed.
 */
@Injectable()
export class NoQueryKeysGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { query } = context
      .switchToHttp()
      .getRequest<{ query?: Record<string, unknown> }>();
    const keys = Object.keys(query ?? {});
    if (keys.length === 0) return true;
    throw buildValidationFailure(
      keys.map((property) => ({
        property,
        constraints: { whitelistValidation: 'not accepted' },
      })),
    );
  }
}
