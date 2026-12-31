import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  NotFoundException,
  Logger,
  Optional,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../decorators/release-authority-probe.decorator';
import { RELEASE_OPERATION_DISABLED_KEY } from '../decorators/release-operation-disabled.decorator';
import { RELEASE_PENDING_REGISTRATION_KEY } from '../decorators/release-pending-registration.decorator';
import {
  RELEASE_OPERATION_ADMITTER,
  type ReleaseOperationAdmitter,
} from '../decorators/release-operation.decorator';
import { isExplicitDevelopmentOrTest } from '../runtime-environment';
import { RELEASE_AUTHORITY_GATE } from '../../release-authority/release-authority-gate.helper';
import {
  RELEASE_EVIDENCE_READER,
  RELEASE_JOURNEY_KEY,
  journeyReleaseVerdict,
  releaseEvidenceDecision,
  releaseRuntimeEnvironment,
  type ReleaseEvidenceDecision,
  type ReleaseEvidenceReader,
  type ReleaseEvidenceSnapshot,
} from './release-evidence-admission.helper';
import { releaseAuthorityUnavailable } from './preprincipal-unavailable.helper';
export { releaseAuthorityUnavailable };

/**
 * Temporary fail-closed production boundary for ADR-007 / INV-AUTHZ-028.
 *
 * BrightPath has no approved production release profile and the signed,
 * operation-level runtime envelope is still OPEN. Deployed/Vercel and explicit
 * production runtimes must therefore refuse every product operation. Only the
 * two explicitly marked, tenant-data-free liveness/readiness probes remain
 * reachable. Development and test traffic is unaffected so the future
 * envelope can be implemented and verified without an unsafe environment
 * bypass being available in a deployment.
 *
 * Feature 40 FR-005 / FR-014 (BP-UX-DESIGN-RELEASE-GATES-001): in a restricted
 * runtime the guard consults the UX release-evidence gate
 * (release-evidence-admission.helper). Design approval (a reviewed wireflow)
 * authorizes implementation only and can never admit release acceptance;
 * missing locale, state, accessibility, recovery or representative-task
 * evidence blocks the journey; evidence counts only for the environment it
 * ran in. Complete evidence is necessary but NOT sufficient: the signed
 * release-profile term is constant false until ADR-007 is accepted, so every
 * unmarked operation is still refused exactly as before.
 *
 * This guard is containment, not the future release-authority implementation.
 * It intentionally has no environment switch that can enable business routes.
 * Feature 08 FR-006: when the per-operation admitter is provided (feature 08
 * CohortProfilesModule), a non-probe route is delegated to it and passes only
 * on an explicit catalogue + signed manifest + profile admit; without it the
 * blanket refusal below stands.
 */
@Injectable()
export class ReleaseAdmissionGuard implements CanActivate {
  private readonly logger = new Logger(ReleaseAdmissionGuard.name);

  constructor(
    private readonly reflector: Reflector,
    @Optional()
    @Inject(RELEASE_EVIDENCE_READER)
    private readonly evidence?: ReleaseEvidenceReader,
    @Optional()
    @Inject(RELEASE_OPERATION_ADMITTER)
    private readonly operationAdmitter?: ReleaseOperationAdmitter,
    @Optional()
    @Inject(RELEASE_AUTHORITY_GATE)
    private readonly authorityGate?: ReleaseOperationAdmitter,
  ) {}

  canActivate(context: ExecutionContext): boolean | Promise<boolean> {
    // FR-009: an operation the profile does not admit has no success path in
    // any runtime. Checked first, so it never reaches a domain read.
    const disabledOperation = this.reflector.getAllAndOverride<
      string | undefined
    >(RELEASE_OPERATION_DISABLED_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (disabledOperation !== undefined) throw operationNotInRelease();

    if (!isReleaseRestrictedRuntime(process.env)) return true;

    const targets = [context.getHandler(), context.getClass()];
    const isProbe = this.reflector.getAllAndOverride<boolean>(
      RELEASE_AUTHORITY_PROBE_KEY,
      targets,
    );
    if (isProbe === true) return true;

    // INV-AUTHZ-566: a route waiting for its register row has no success path
    // here, whatever a manifest names, so no authority is consulted for it.
    if (
      this.reflector.getAllAndOverride<boolean>(
        RELEASE_PENDING_REGISTRATION_KEY,
        targets,
      ) === true
    )
      throw operationNotInRelease();

    const journeyId = this.reflector.getAllAndOverride<string | undefined>(
      RELEASE_JOURNEY_KEY,
      targets,
    );
    const decision = this.decide(journeyId);
    // Unreachable while SIGNED_RELEASE_PROFILE_AUTHORITY is false.
    if (decision.serve) return true;

    // ADR-007 section 7 (INV-AUTHZ-043): when the release-authority gate is
    // provided it is the single per-operation authority: verified boot policy,
    // deployed catalogue, exactly one selected manifest and the durable fence,
    // read fresh on every request. It supersedes the feature 08 admitter, which
    // still decides when only it is provided (FR-006). Either refuses with the
    // registered response; with no admitted ENABLED manifest nothing passes.
    const admitter = this.authorityGate ?? this.operationAdmitter;
    if (admitter) {
      return admitter.admitRestricted(context);
    }

    // Denial signal without identifiers or payloads (CLAUDE.md rule 8).
    this.logger.warn(
      `release_admission_denied_total{reason=${decision.reason}} missing=${decision.missing.length}`,
    );
    throw releaseAuthorityUnavailable();
  }

  /**
   * FR-005: what the evidence proves for a journey in this runtime, without
   * the signed-authority term. A wireflow-only journey answers
   * `implementation_authorized: true, release_accepted: false`.
   */
  evaluateJourneyCompletion(
    journeyId: string,
    snapshot?: ReleaseEvidenceSnapshot | null,
  ): Omit<ReleaseEvidenceDecision, 'serve'> {
    const environment = releaseRuntimeEnvironment(process.env);
    const evidence =
      snapshot === undefined
        ? this.readSnapshot(journeyId, environment)
        : snapshot;
    return journeyReleaseVerdict(journeyId, evidence, environment);
  }

  private decide(journeyId: string | undefined): ReleaseEvidenceDecision {
    const environment = releaseRuntimeEnvironment(process.env);
    const snapshot = journeyId
      ? this.readSnapshot(journeyId, environment)
      : null;
    return releaseEvidenceDecision(journeyId, snapshot, environment);
  }

  /** A failing or absent evidence source is no evidence (fail closed). */
  private readSnapshot(
    journeyId: string,
    environment: string,
  ): ReleaseEvidenceSnapshot | null {
    if (!this.evidence) return null;
    try {
      return this.evidence.snapshot(journeyId, environment);
    } catch {
      this.logger.warn('release_evidence_read_failed_total');
      return null;
    }
  }
}

// releaseAuthorityUnavailable lives in the decorator-free preprincipal-unavailable.helper (re-exported above),
// so session-store code can use the one registered refusal without loading this decorated guard.

/** The one disabled-operation answer this guard gives (O-53-4). */
function operationNotInRelease(): NotFoundException {
  return new NotFoundException({
    statusCode: 404,
    error: 'Not Found',
    code: 'RELEASE.OPERATION.DISABLED',
    message: 'This operation is not available in this release.',
  });
}

/** Exported for exhaustive environment-boundary tests. */
export function isReleaseRestrictedRuntime(
  given: Readonly<Record<string, string | undefined>>,
): boolean {
  // An absent NODE_ENV in the given record is production; it must not fall
  // through to the helper's process.env default (INV-SEC-057).
  const environment: Readonly<Record<string, string | undefined>> = {
    ...given,
    NODE_ENV: given.NODE_ENV ?? '',
  };
  return (
    !isExplicitDevelopmentOrTest(environment.NODE_ENV) ||
    environment.VERCEL === '1' ||
    environment.VERCEL_ENV !== undefined
  );
}
