import type { AdmissionContext } from './manifest-admission.helper';
import {
  ReleaseAuthorityAdmissionStore,
  type AdmissionIntent,
} from './release-authority-admission.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { sha256Digest } from './release-authority-canonical.helper';
import { admissionIdempotencyKey } from './release-authority-admission-write.helper';
import { deploymentTargetKey } from './release-authority.types';
import { authenticateOperator } from './release-authority-control-auth.helper';
import type { ReleaseAuthorityControlStore } from './release-authority-control-store.service';
import {
  cohortChangeIdempotencyKey,
  parseCohortChange,
  parseKeyRevocation,
} from './release-authority-control-document.helper';
import {
  transitionIdempotencyKey,
  transitionRequestDigest,
  type TransitionRequest,
} from './release-authority-transition.helper';

/** Server authentication adapter, not an HTTP DTO or caller assertion. */
export interface OperatorSession {
  principal: string;
  owner: boolean;
  platform_operator: boolean;
  mfa_stepped_up: boolean;
  channel: 'BFF' | 'OPERATOR';
  csrf_verified: boolean;
  rate_limit_allowed: boolean;
  idempotency_key: string;
  evidence_digest: string;
}
export interface ControlAuthority {
  /** Must resolve a live server-owned session; unknown/expired sessions return null. */
  session(reference: string): Promise<OperatorSession | null>;
  /** Fresh verified boot/build/clock material. No default production policy. */
  context(): Promise<AdmissionContext | null>;
}
const refused = (code: string) => ({ outcome: 'REFUSED' as const, code });

/** D-CP-1: only seven application operations; no independent raw writes. */
export class ReleaseAuthorityControlService {
  constructor(
    private readonly admissions: Pick<
      ReleaseAuthorityAdmissionStore,
      'admitArtifact' | 'admitProfile'
    >,
    private readonly store: Pick<
      ReleaseAuthorityStore,
      'transition' | 'lookupIntent'
    >,
    private readonly authority: ControlAuthority,
    private readonly effects: Pick<
      ReleaseAuthorityControlStore,
      'revokeKey' | 'changeCohort'
    >,
  ) {}

  async admitArtifact(
    reference: string,
    bytes: string,
    intent: AdmissionIntent,
  ) {
    const auth = await this.authenticate(
      reference,
      sha256Digest(bytes),
      (ctx) =>
        admissionIdempotencyKey(
          'ADMIT_ARTIFACT',
          deploymentTargetKey(ctx.target),
          sha256Digest(bytes),
          intent,
        ),
    );
    if (!auth || auth.session.principal !== intent.actor_ref)
      return refused('OPERATOR_SESSION_REQUIRED');
    return this.admissions.admitArtifact(bytes, auth.context, intent);
  }

  async admitProfile(
    reference: string,
    bytes: string,
    intent: AdmissionIntent,
  ) {
    const auth = await this.authenticate(
      reference,
      sha256Digest(bytes),
      (ctx) =>
        admissionIdempotencyKey(
          'ADMIT',
          deploymentTargetKey(ctx.target),
          sha256Digest(bytes),
          intent,
        ),
    );
    if (!auth || auth.session.principal !== intent.actor_ref)
      return refused('OPERATOR_SESSION_REQUIRED');
    return this.admissions.admitProfile(bytes, auth.context, intent);
  }

  async transition(reference: string, request: TransitionRequest) {
    const auth = await this.authenticate(
      reference,
      transitionRequestDigest(request),
      transitionIdempotencyKey(request),
    );
    if (!auth || auth.session.principal !== request.actor_ref)
      return refused('OPERATOR_SESSION_REQUIRED');
    if (deploymentTargetKey(auth.context.target) !== request.target_key)
      return refused('TARGET_NOT_BOUND');
    // D-CP-3: unsigned owner disable only. Expiry/supersession and automated
    // aborts need server-derived initiators, not caller-supplied state changes.
    if (!auth.session.owner) return refused('OWNER_REQUIRED');
    if (request.to === 'EXPIRED' || request.to === 'SUPERSEDED')
      return refused('SERVER_INITIATOR_REQUIRED');
    return this.store.transition(
      request,
      auth.context.policy,
      auth.context.profile_contract,
    );
  }

  /** D-CP-8: signed cohort revision; the server classifies and picks the signer class. */
  async changeCohort(reference: string, bytes: string, membership: string) {
    const auth = await this.authenticate(
      reference,
      sha256Digest(bytes),
      (ctx) => {
        const doc = parseCohortChange(
          bytes,
          membership,
          deploymentTargetKey(ctx.target),
        );
        return doc.ok
          ? cohortChangeIdempotencyKey(
              doc.body.target_key,
              doc.body.cohort_id,
              doc.body.new_revision,
              sha256Digest(bytes),
            )
          : '';
      },
    );
    if (!auth) return refused('OPERATOR_SESSION_REQUIRED');
    return this.effects.changeCohort(
      bytes,
      membership,
      auth.context,
      auth.session.principal,
    );
  }

  /** D-CP-7: root-signed revocation document; a session alone never revokes. */
  async revokeKey(reference: string, bytes: string) {
    const auth = await this.authenticate(
      reference,
      sha256Digest(bytes),
      (ctx) => {
        const doc = parseKeyRevocation(bytes, deploymentTargetKey(ctx.target));
        return doc.ok ? doc.body.idempotency_key : '';
      },
    );
    if (!auth) return refused('OPERATOR_SESSION_REQUIRED');
    return this.effects.revokeKey(bytes, auth.context, auth.session.principal);
  }

  async recover(reference: string, request: TransitionRequest) {
    const recovery = { ...request, recovery: true };
    // Uses the ordinary atomic transition engine, but a distinct intent digest
    // and operation namespace. Durable successor and anti-rollback checks run
    // inside that transaction, never against a caller's claimed predecessor.
    return this.transition(reference, recovery);
  }

  async lookup(reference: string, intentId: string) {
    const auth = await this.authenticate(
      reference,
      sha256Digest(intentId),
      intentId,
    );
    if (!auth) return refused('OPERATOR_SESSION_REQUIRED');
    return this.store.lookupIntent(
      deploymentTargetKey(auth.context.target),
      intentId,
      auth.session.principal,
    );
  }

  private authenticate(
    reference: string,
    digest: string,
    key: string | ((ctx: AdmissionContext) => string),
  ) {
    return authenticateOperator(this.authority, reference, digest, key);
  }
}
