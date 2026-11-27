import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  OfflineEnvelope,
  OfflineEnvelopePart,
  validateOfflineEnvelope,
} from '../common/graph-typed-offline-policy-helper';

/**
 * Feature 39 FR-001 / US-39.1: admitted offline-envelope registry.
 *
 * An offline journey (GET /offline/preload, POST /sync/offline-pack) is
 * reachable only when the compiled release profile admits a COMPLETE envelope
 * for it: preload authority, partition, versions, limits, stale state,
 * custody and logout/revocation recovery (OFFLINE_ENVELOPE_PARTS in
 * graph-typed-offline-policy-helper). Admission
 * rejects an envelope that lacks any part, so an incomplete promise can never
 * be served.
 *
 * FIRST_SCHOOL_PORTAL_V1 is online-only (LB-18): the compiled set is EMPTY,
 * so every offline journey answers the registered disabled-operation response
 * (404 RELEASE.OPERATION.DISABLED) before any domain read. Envelope values for
 * later native profiles come from that profile, never defaulted here.
 */

export const OFFLINE_PRELOAD_JOURNEY = 'offline.preload';
export const OFFLINE_PACK_JOURNEY = 'legacy.sync.offline_pack';

/** Compiled release-profile envelopes. Empty: no profile admits offline (LB-18). */
export const COMPILED_OFFLINE_ENVELOPES: readonly OfflineEnvelope[] = [];

export type EnvelopeAdmissionResult =
  | { admitted: true; journey_id: string }
  | {
      admitted: false;
      journey_id: string;
      missing: OfflineEnvelopePart[];
      invalid: string[];
    };

/** What an admitted journey carries in its response (no custody secrets). */
export interface AdmittedEnvelopeSummary {
  journey_id: string;
  preload_authority: { catalogue_operation_id: string };
  partition: {
    principal_id: string;
    tenant_id: string;
    school_id: string;
    schema_profile_version: string;
  };
  versions: { dataset_version: string; operation_versions: string[] };
  limits: { max_items: number; max_bytes: number };
  stale_state: {
    max_age_seconds: number;
    on_stale: 'LOCK' | 'READ_ONLY_LABELLED';
  };
  /** Local intent is pending, never server-committed (FR-002). */
  local_result_label: 'LOCAL_PENDING';
  device_loss_rpo_statement: string;
}

function partitionKey(
  journeyId: string,
  principalId: string,
  tenantId: string,
): string {
  return `${journeyId}\u0000${principalId}\u0000${tenantId}`;
}

/**
 * Pure admission step: a new registry map is returned only when the envelope
 * is complete and valid; otherwise the registry is unchanged and the missing
 * parts are named.
 */
export function admitOfflineEnvelope(
  registry: ReadonlyMap<string, OfflineEnvelope>,
  env: OfflineEnvelope,
): {
  registry: ReadonlyMap<string, OfflineEnvelope>;
  result: EnvelopeAdmissionResult;
} {
  const journeyId = typeof env?.journey_id === 'string' ? env.journey_id : '';
  const verdict = validateOfflineEnvelope(env);
  if (verdict.admitted !== true || journeyId.trim() === '') {
    const missing = verdict.admitted === true ? [] : [...verdict.missing];
    const invalid = verdict.admitted === true ? [] : [...verdict.invalid];
    if (journeyId.trim() === '') invalid.push('journey_id');
    return {
      registry,
      result: { admitted: false, journey_id: journeyId, missing, invalid },
    };
  }
  const partition = env.partition as NonNullable<OfflineEnvelope['partition']>;
  const next = new Map(registry);
  next.set(
    partitionKey(journeyId, partition.principal_id, partition.tenant_id),
    env,
  );
  return { registry: next, result: { admitted: true, journey_id: journeyId } };
}

export function summarizeEnvelope(
  env: OfflineEnvelope,
): AdmittedEnvelopeSummary {
  const p = env.partition as NonNullable<OfflineEnvelope['partition']>;
  const v = env.versions as NonNullable<OfflineEnvelope['versions']>;
  const l = env.limits as NonNullable<OfflineEnvelope['limits']>;
  const s = env.stale_state as NonNullable<OfflineEnvelope['stale_state']>;
  return {
    journey_id: env.journey_id,
    preload_authority: {
      catalogue_operation_id: (
        env.preload_authority as NonNullable<
          OfflineEnvelope['preload_authority']
        >
      ).catalogue_operation_id,
    },
    partition: {
      principal_id: p.principal_id,
      tenant_id: p.tenant_id,
      school_id: p.school_id,
      schema_profile_version: p.schema_profile_version,
    },
    versions: {
      dataset_version: v.dataset_version,
      operation_versions: [...v.operation_versions],
    },
    limits: { max_items: l.max_items, max_bytes: l.max_bytes },
    stale_state: { max_age_seconds: s.max_age_seconds, on_stale: s.on_stale },
    local_result_label: 'LOCAL_PENDING',
    device_loss_rpo_statement: env.device_loss_rpo_statement as string,
  };
}

@Injectable()
export class OfflineEnvelopeAdmissionHelper {
  private registry: ReadonlyMap<string, OfflineEnvelope> = new Map();
  private readonly rejections: EnvelopeAdmissionResult[] = [];

  constructor() {
    for (const env of COMPILED_OFFLINE_ENVELOPES) this.admit(env);
  }

  /** Admission: an incomplete envelope is rejected and never registered. */
  admit(env: OfflineEnvelope): EnvelopeAdmissionResult {
    const { registry, result } = admitOfflineEnvelope(this.registry, env);
    this.registry = registry;
    if (!result.admitted) this.rejections.push(result);
    return result;
  }

  rejected(): readonly EnvelopeAdmissionResult[] {
    return this.rejections;
  }

  /**
   * Gate called by the offline controllers BEFORE any domain read. The caller
   * scope comes from the verified JWT only; a missing tenant or a journey with
   * no admitted envelope for this principal + tenant answers the registered
   * disabled-operation response, which never reveals whether data exists.
   */
  requireAdmitted(
    journeyId: string,
    principalId: string | undefined,
    tenantId: string | undefined,
  ): AdmittedEnvelopeSummary {
    const env =
      principalId && tenantId
        ? this.registry.get(partitionKey(journeyId, principalId, tenantId))
        : undefined;
    if (!env || validateOfflineEnvelope(env).admitted !== true) {
      throw new DomainException(
        ErrorCode.RELEASE_OPERATION_DISABLED,
        'This operation is not available.',
      );
    }
    return summarizeEnvelope(env);
  }
}
