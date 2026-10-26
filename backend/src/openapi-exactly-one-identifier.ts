import type { OpenAPIObject } from '@nestjs/swagger';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';

/**
 * Request schemas whose identifier fields are mutually exclusive: exactly one
 * of the listed properties must be present. class-validator enforces it on the
 * wire; this publishes the same rule machine-readably as the vendor extension
 * `x-exactly-one-of`.
 *
 * It is deliberately NOT a `oneOf` of `required` branches: the pinned OpenAPI
 * Generator 7.20.0 (dart-dio, built_value) turns such a schema into a
 * composed model whose generated Dart has duplicate `result` declarations and
 * does not compile, so a standard `oneOf` cannot be published for this schema
 * until the generator pin moves.
 */
export const EXACTLY_ONE_IDENTIFIER_SCHEMAS: Readonly<
  Record<string, readonly [string, string]>
> = {
  ConfirmUploadDto: ['reservationId', 'path'],
};

export const EXACTLY_ONE_OF_EXTENSION = 'x-exactly-one-of';

interface ExclusiveIdentifierSchema extends SchemaObject {
  'x-exactly-one-of'?: string[];
}

export function applyExactlyOneIdentifier(
  document: OpenAPIObject,
): OpenAPIObject {
  const schemas = document.components?.schemas ?? {};
  for (const [name, identifiers] of Object.entries(
    EXACTLY_ONE_IDENTIFIER_SCHEMAS,
  )) {
    const schema = schemas[name] as ExclusiveIdentifierSchema | undefined;
    if (!schema || '$ref' in schema) continue;
    schema['x-exactly-one-of'] = [...identifiers];
  }
  return document;
}
