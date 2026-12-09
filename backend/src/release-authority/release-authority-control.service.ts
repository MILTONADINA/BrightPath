import type { AdmissionContext } from './manifest-admission.helper';
import {
  ReleaseAuthorityAdmissionStore,
  type AdmissionIntent,
} from './release-authority-admission.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { sha256Digest } from './release-authority-canonical.helper';
import { admissionIdempotencyKey } from './release-authority-admission-write.helper';
import { STEP_UP_NOT_CONSUMED } from './release-authority-admission-run.helper';
import { deploymentTargetKey } from './release-authority.types';
import {
  authenticateOperator,
  type ControlAuthority,
} from './release-authority-control-auth.helper';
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

export type {
  ControlAuthority,
  OperatorSession,
} from './release-authority-control-auth.helper';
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

  admitArtifact(reference: string, bytes: string, intent: AdmissionIntent) {
    return this.admit('ADMIT_ARTIFACT', reference, bytes, intent);
  }

  admitProfile(reference: string, bytes: string, intent: AdmissionIntent) {
    return this.admit('ADMIT', reference, bytes, intent);
  }

  private async admit(
    action: 'ADMIT' | 'ADMIT_ARTIFACT',
    reference: string,
    bytes: string,
    intent: AdmissionIntent,
  ) {
    const auth = await this.authenticate(
      reference,
      sha256Digest(bytes),
      (ctx) =>
        admissionIdempotencyKey(
          action,
          deploymentTargetKey(ctx.target),
          sha256Digest(bytes),
          intent,
        ),
    );
    if (!auth || auth.session.principal !== intent.actor_ref)
      return refused('OPERATOR_SESSION_REQUIRED');
    const admit =
      action === 'ADMIT'
        ? this.admissions.admitProfile
        : this.admissions.admitArtifact;
    const out = await admit.call(
      this.admissions,
      bytes,
      auth.context,
      intent,
      auth.consume,
    );
    // An unspent bound step-up is the registered session refusal, not a 503.
    return out.outcome === 'REFUSED' &&
      out.findings.includes(STEP_UP_NOT_CONSUMED)
      ? refused(STEP_UP_NOT_CONSUMED)
      : out;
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
      auth.consume,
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
      auth.consume,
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
    return this.effects.revokeKey(
      bytes,
      auth.context,
      auth.session.principal,
      auth.consume,
    );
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
    // Ruling R1: a lookup writes nothing, so its step-up is spent on its own.
    if (!auth || !(await auth.consume()))
      return refused('OPERATOR_SESSION_REQUIRED');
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
