import type { OpenAPIObject } from '@nestjs/swagger';
import { APP_ROLES } from './auth/app-roles';

/**
 * Publish backend-owned vocabularies as named component schemas, so generated
 * clients (packages/shared, packages/dart-sdk) consume the canonical list
 * instead of a copy (CLAUDE.md rule 10).
 *
 * `AppRole` is a standalone schema on purpose. It is NOT bound to a response
 * field: responses such as CurrentUserRolesResponseDto return stored role
 * strings, which the database does not constrain to APP_ROLES. Typing such a
 * field as the enum would publish a promise the server does not enforce, and a
 * generated Dart enum without an unknown fallback would throw on a legacy row.
 */
export function applyVocabularySchemas(document: OpenAPIObject): OpenAPIObject {
  document.components ??= {};
  document.components.schemas ??= {};
  document.components.schemas.AppRole = {
    type: 'string',
    description:
      'Canonical role vocabulary (backend/src/auth/app-roles.ts APP_ROLES).',
    enum: [...new Set(Object.values(APP_ROLES))],
  };
  return document;
}
