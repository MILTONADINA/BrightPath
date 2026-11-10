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
  };
}

export function ApiReplayPolicy(input: ApiReplayPolicyInput) {
  const declaration = resolveApiReplayPolicy(input);
  return applyDecorators(
    SetMetadata(API_REPLAY_POLICY_KEY, declaration),
    SkipIdempotency(),
    ApiExtension(
      API_REPLAY_OPENAPI_EXTENSION,
      apiReplayOpenApiExtension(declaration),
    ),
    ApiHeader({
      name: 'Idempotency-Key',
      required: true,
      description:
        'Client-minted key bound to intent_id and the semantic digest',
    }),
  );
}
