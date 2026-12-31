import {
  Injectable,
  ParseUUIDPipe,
  type ArgumentMetadata,
} from '@nestjs/common';
import { Transform } from 'class-transformer';

/**
 * A UUID has one canonical form, lower case. PostgreSQL returns ids in it, and
 * ids are compared, grouped and hashed as text, so an id a request carries is
 * brought to that form before any use.
 */
export const canonicalId = (id: string): string => id.toLowerCase();

const canonical = (value: unknown): unknown =>
  typeof value === 'string' ? canonicalId(value) : value;

/** Put beside `@IsUUID` on an id, or a list of ids, of a request body. */
export function CanonicalUuid(): PropertyDecorator {
  return Transform(({ value }: { value: unknown }) =>
    Array.isArray(value) ? value.map(canonical) : canonical(value),
  );
}

/** `ParseUUIDPipe` for a path id that is compared after the query. */
@Injectable()
export class CanonicalParseUUIDPipe extends ParseUUIDPipe {
  override async transform(
    value: string,
    metadata: ArgumentMetadata,
  ): Promise<string> {
    return canonicalId(await super.transform(value, metadata));
  }
}
