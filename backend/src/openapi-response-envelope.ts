import type { INestApplication } from '@nestjs/common';
import { type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import type {
  ReferenceObject,
  SchemaObject,
} from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { applyGlobalServiceUnavailable } from './openapi-service-unavailable';

import { applyAuthFailureResponses } from './openapi-auth-failure-responses';
import { applyVocabularySchemas } from './openapi-vocabulary-schemas';
import { applyCourseMaterialJsonBody } from './academic/course-material-openapi-body';
import { applyOfflineRecoverySchemas } from './offline/offline-recovery-openapi-schemas';
import { applyTranscriptSchemas } from './grades/transcript-openapi-schemas';
import { retainDeprecatedTestDataContract } from './admin/admin-test-data-openapi.helper';

type SwaggerConfig = Omit<OpenAPIObject, 'paths'>;
type OpenApiSchema = SchemaObject | ReferenceObject;

const HTTP_METHODS = [
  'get',
  'put',
  'post',
  'delete',
  'options',
  'head',
  'patch',
  'trace',
] as const;

const ENVELOPE_MARKER = 'x-brightpath-response-envelope';
const RESPONSE_META_SCHEMA = 'BrightPathResponseMeta';

interface EnvelopeMarkedSchema extends SchemaObject {
  'x-brightpath-response-envelope'?: boolean;
}

/**
 * Build the document used by Swagger UI, openapi.json, and generated clients.
 * Nest describes controller return values before global interceptors run, so a
 * raw createDocument() lies about BrightPath's actual success wire format.
 */
export function createBrightPathOpenApiDocument(
  app: INestApplication,
  config: SwaggerConfig,
): OpenAPIObject {
  return applyTranscriptSchemas(
    applyOfflineRecoverySchemas(
      applyCourseMaterialJsonBody(
        applyVocabularySchemas(
          applyAuthFailureResponses(
            applyGlobalServiceUnavailable(
              applyGlobalResponseEnvelope(
                retainDeprecatedTestDataContract(
                  SwaggerModule.createDocument(app, config),
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

/**
 * Describe the global ResponseInterceptor for every documented JSON 2xx body.
 * Explicit success-shaped controller responses are already passed through by
 * the interceptor and therefore must not be double-wrapped.
 */
export function applyGlobalResponseEnvelope(
  document: OpenAPIObject,
): OpenAPIObject {
  let wrappedAnyResponse = false;

  for (const pathItem of Object.values(document.paths)) {
    if (!pathItem) continue;
    for (const method of HTTP_METHODS) {
      const operation = pathItem[method];
      if (!operation) continue;
      for (const [status, response] of Object.entries(
        operation.responses ?? {},
      )) {
        if (!response || !isSuccessStatus(status) || '$ref' in response)
          continue;
        for (const [mediaType, media] of Object.entries(
          response.content ?? {},
        )) {
          if (!isJsonMediaType(mediaType) || !media.schema) continue;
          if (isGuaranteedSuccessShape(media.schema, document)) continue;

          media.schema = responseEnvelope(media.schema);
          wrappedAnyResponse = true;
        }
      }
    }
  }

  if (wrappedAnyResponse) ensureResponseMetaSchema(document);
  return document;
}

function isSuccessStatus(status: string): boolean {
  return /^2(?:\d\d|XX)$/i.test(status);
}

function isJsonMediaType(mediaType: string): boolean {
  return /^(?:application|text)\/(?:[^;]+\+)?json(?:;|$)/i.test(mediaType);
}

function responseEnvelope(payload: OpenApiSchema): EnvelopeMarkedSchema {
  return {
    type: 'object',
    required: ['success', 'data'],
    properties: {
      success: { type: 'boolean', enum: [true] },
      data: payload,
      message: { type: 'string' },
      meta: { $ref: `#/components/schemas/${RESPONSE_META_SCHEMA}` },
    },
    [ENVELOPE_MARKER]: true,
  };
}

/** True only when every value admitted by the schema carries `success`. */
function isGuaranteedSuccessShape(
  schema: OpenApiSchema,
  document: OpenAPIObject,
  seenRefs = new Set<string>(),
): boolean {
  if (
    !('$ref' in schema) &&
    (schema as EnvelopeMarkedSchema)[ENVELOPE_MARKER] === true
  )
    return true;
  if ('$ref' in schema) {
    if (seenRefs.has(schema.$ref)) return false;
    const resolved = resolveSchemaReference(schema.$ref, document);
    if (!resolved) return false;
    const nextRefs = new Set(seenRefs).add(schema.$ref);
    return isGuaranteedSuccessShape(resolved, document, nextRefs);
  }

  if (schema.properties && 'success' in schema.properties) return true;
  if (
    schema.allOf?.some((part) =>
      isGuaranteedSuccessShape(part, document, seenRefs),
    )
  ) {
    return true;
  }
  if (
    schema.oneOf?.length &&
    schema.oneOf.every((part) =>
      isGuaranteedSuccessShape(part, document, seenRefs),
    )
  ) {
    return true;
  }
  return Boolean(
    schema.anyOf?.length &&
    schema.anyOf.every((part) =>
      isGuaranteedSuccessShape(part, document, seenRefs),
    ),
  );
}

function resolveSchemaReference(
  ref: string,
  document: OpenAPIObject,
): SchemaObject | ReferenceObject | undefined {
  const prefix = '#/components/schemas/';
  if (!ref.startsWith(prefix)) return undefined;
  const encodedName = ref.slice(prefix.length);
  const name = encodedName.replace(/~1/g, '/').replace(/~0/g, '~');
  return document.components?.schemas?.[name];
}

function ensureResponseMetaSchema(document: OpenAPIObject): void {
  document.components ??= {};
  document.components.schemas ??= {};
  document.components.schemas[RESPONSE_META_SCHEMA] ??= {
    type: 'object',
    properties: {
      total: { type: 'integer', minimum: 0 },
      count: { type: 'integer', minimum: 0 },
      page: { type: 'integer', minimum: 1 },
      limit: { type: 'integer', minimum: 1 },
      timestamp: { type: 'string', format: 'date-time' },
    },
    additionalProperties: true,
  };
}
