import { Transform } from 'class-transformer';

/**
 * PostgreSQL matches a uuid typed in any case, so an application comparison, a
 * chain key or a stored request must use one form. Lower case is that form.
 */
export const canonicalLmsId = (id: string): string => id.toLowerCase();

export const sameLmsId = (a: string, b: string): boolean =>
  canonicalLmsId(a) === canonicalLmsId(b);

/** DTO boundary: a person or record id reaches the service in canonical form. */
export const CanonicalId = (): PropertyDecorator =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? canonicalLmsId(value) : value,
  );
