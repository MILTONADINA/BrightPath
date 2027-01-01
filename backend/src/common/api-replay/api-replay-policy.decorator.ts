/**
 * BPB-API-REPLAY FR-001 / FR-009 / FR-010 — per-operation replay declaration.
 *
 * An effectful route declares its catalogue operation, typed replay semantic
 * and client replay policy. The declaration is published through OpenAPI as the
 * `x-brightpath-replay` extension, so the generated projections carry the
 * policy (the projections themselves change only through the pinned
 * generators). A declared route is served by the intent primitive
 * (api-replay-intent-transaction.helper.ts) instead of the method-keyed global
 * interceptor, so the transport method never selects a replay behaviour.
 */
import { applyDecorators, SetMetadata } from '@nestjs/common';
import { ApiExtension, ApiHeader } from '@nestjs/swagger';
import { SkipIdempotency } from '../skip-idempotency.decorator';
import {
  type ClientReplayPolicy,
  defaultClientPolicy,
  type ReplaySemantic,
} from '../graph-api-replay-policy-helper';

export const API_REPLAY_POLICY_KEY = 'bp:api-replay-policy';
export const API_REPLAY_OPENAPI_EXTENSION = 'x-brightpath-replay';

export interface ApiReplayPolicyInput {
  readonly catalogueOperationId: string;
  readonly semantic: ReplaySemantic;
  /** Omitted: the fail-closed default for the semantic. */
  readonly clientPolicy?: ClientReplayPolicy;
  readonly schoolScoped: boolean;
  readonly digestVersion: number;
  /**
   * Body fields that carry the operation's authoritative base version (for
   * example `_base_updated_at`). They are bound into `base_versions`; an absent
   * value is bound as API_REPLAY_BASE_ABSENT (the client asserts no prior
   * version), and the effect itself still enforces the version check.
   */
  readonly baseVersionFields?: readonly string[];
}

export interface ApiReplayPolicyDeclaration extends ApiReplayPolicyInput {
  readonly clientPolicy: ClientReplayPolicy;
}

export function resolveApiReplayPolicy(
  input: ApiReplayPolicyInput,
): ApiReplayPolicyDeclaration {
  return {
    ...input,
    clientPolicy: input.clientPolicy ?? defaultClientPolicy(input.semantic),
  };
}

/** The OpenAPI extension body; snake_case per the API identifier contract. */
export function apiReplayOpenApiExtension(d: ApiReplayPolicyDeclaration) {
  return {
    catalogue_operation_id: d.catalogueOperationId,
    replay_semantic: d.semantic,
    client_replay_policy: d.clientPolicy,
    digest_version: d.digestVersion,
    school_scoped: d.schoolScoped,
    ...(d.baseVersionFields?.length
      ? { base_version_fields: [...d.baseVersionFields] }
      : {}),
  };
}

const idempotencyKeyHeader = () =>
  ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Client-minted key bound to intent_id and the semantic digest',
  });

export function ApiReplayPolicy(input: ApiReplayPolicyInput) {
  const declaration = resolveApiReplayPolicy(input);
  return applyDecorators(
    SetMetadata(API_REPLAY_POLICY_KEY, declaration),
    SkipIdempotency(),
    ApiExtension(
      API_REPLAY_OPENAPI_EXTENSION,
      apiReplayOpenApiExtension(declaration),
    ),
    idempotencyKeyHeader(),
  );
}

// ------------------------------------------- per-path-parameter declarations

/**
 * One transport route that dispatches several catalogue operations by a path
 * parameter (for example POST /sync/:table). Each parameter value is its own
 * operation with its own semantic and client policy, so the HTTP method never
 * selects the replay behaviour. A value that is not listed is NOT declared and
 * the dispatch refuses it before any write (deny by default).
 */
export const API_REPLAY_PARAM_POLICY_KEY = 'bp:api-replay-param-policy';

export interface ApiReplayParamPolicyInput {
  readonly param: string;
  readonly operations: Readonly<Record<string, ApiReplayPolicyInput>>;
}

export interface ApiReplayParamPolicyDeclaration {
  readonly param: string;
  readonly operations: Readonly<Record<string, ApiReplayPolicyDeclaration>>;
}

export function resolveApiReplayParamPolicy(
  input: ApiReplayParamPolicyInput,
): ApiReplayParamPolicyDeclaration {
  if (!input.param.trim()) {
    throw new Error('ApiReplayPolicyByParam requires a path parameter name');
  }
  const operations: Record<string, ApiReplayPolicyDeclaration> = {};
  for (const [value, op] of Object.entries(input.operations)) {
    operations[value] = resolveApiReplayPolicy(op);
  }
  return { param: input.param, operations };
}

/** The declaration for one request's parameter value, or null (undeclared). */
export function apiReplayPolicyForParams(
  declaration: ApiReplayParamPolicyDeclaration,
  params: Readonly<Record<string, unknown>> | undefined,
): ApiReplayPolicyDeclaration | null {
  const value = params?.[declaration.param];
  if (typeof value !== 'string') return null;
  return Object.prototype.hasOwnProperty.call(declaration.operations, value)
    ? declaration.operations[value]
    : null;
}

/** Published per operation: one entry per declared parameter value. */
export function apiReplayParamOpenApiExtension(
  d: ApiReplayParamPolicyDeclaration,
) {
  const operations: Record<
    string,
    ReturnType<typeof apiReplayOpenApiExtension>
  > = {};
  for (const [value, op] of Object.entries(d.operations)) {
    operations[value] = apiReplayOpenApiExtension(op);
  }
  return {
    dispatch_param: d.param,
    undeclared_value: 'REFUSED',
    operations,
  };
}

export function ApiReplayPolicyByParam(input: ApiReplayParamPolicyInput) {
  const declaration = resolveApiReplayParamPolicy(input);
  return applyDecorators(
    SetMetadata(API_REPLAY_PARAM_POLICY_KEY, declaration),
    SkipIdempotency(),
    ApiExtension(
      API_REPLAY_OPENAPI_EXTENSION,
      apiReplayParamOpenApiExtension(declaration),
    ),
    idempotencyKeyHeader(),
  );
}

// ---------------------------------------------- per-body-field declarations

/**
 * One transport route that carries several catalogue operations selected by a
 * body field (for example POST /sync/intents, whose generated record names its
 * `operation_id`). Each listed value is its own operation with its own
 * semantic and client policy; a value that is not listed, or a body without
 * the field, is NOT declared and the dispatch refuses it before any write
 * (deny by default). The transport method never selects the behaviour.
 */
export const API_REPLAY_BODY_POLICY_KEY = 'bp:api-replay-body-policy';

export interface ApiReplayBodyPolicyInput {
  readonly field: string;
  readonly operations: Readonly<Record<string, ApiReplayPolicyInput>>;
  /**
   * The handler dispatches each intent itself (api-replay-per-intent.helper);
   * `batchField` names the body array of a batch of them.
   */
  readonly perIntent?: { readonly batchField: string };
}

export interface ApiReplayBodyPolicyDeclaration {
  readonly field: string;
  readonly operations: Readonly<Record<string, ApiReplayPolicyDeclaration>>;
  readonly perIntent?: { readonly batchField: string };
}

export function resolveApiReplayBodyPolicy(
  input: ApiReplayBodyPolicyInput,
): ApiReplayBodyPolicyDeclaration {
  if (!input.field.trim()) {
    throw new Error('ApiReplayPolicyByBody requires a body field name');
  }
  const operations: Record<string, ApiReplayPolicyDeclaration> = {};
  for (const [value, op] of Object.entries(input.operations)) {
    operations[value] = resolveApiReplayPolicy(op);
  }
  return {
    field: input.field,
    operations,
    ...(input.perIntent ? { perIntent: input.perIntent } : {}),
  };
}

/** The declaration for one request body's field value, or null (undeclared). */
export function apiReplayPolicyForBody(
  declaration: ApiReplayBodyPolicyDeclaration,
  body: unknown,
): ApiReplayPolicyDeclaration | null {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return null;
  }
  const value = (body as Record<string, unknown>)[declaration.field];
  if (typeof value !== 'string') return null;
  return Object.prototype.hasOwnProperty.call(declaration.operations, value)
    ? declaration.operations[value]
    : null;
}

/** Published per operation: one entry per declared body-field value. */
export function apiReplayBodyOpenApiExtension(
  d: ApiReplayBodyPolicyDeclaration,
) {
  const operations: Record<
    string,
    ReturnType<typeof apiReplayOpenApiExtension>
  > = {};
  for (const [value, op] of Object.entries(d.operations)) {
    operations[value] = apiReplayOpenApiExtension(op);
  }
  return {
    dispatch_body_field: d.field,
    undeclared_value: 'REFUSED',
    operations,
  };
}

export function ApiReplayPolicyByBody(input: ApiReplayBodyPolicyInput) {
  const declaration = resolveApiReplayBodyPolicy(input);
  return applyDecorators(
    SetMetadata(API_REPLAY_BODY_POLICY_KEY, declaration),
    SkipIdempotency(),
    ApiExtension(
      API_REPLAY_OPENAPI_EXTENSION,
      apiReplayBodyOpenApiExtension(declaration),
    ),
    idempotencyKeyHeader(),
  );
}
