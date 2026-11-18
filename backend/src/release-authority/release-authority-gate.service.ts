import {
  Inject,
  Injectable,
  Logger,
  type ExecutionContext,
} from '@nestjs/common';
import type { ReleaseOperationAdmitter } from '../common/decorators/release-operation.decorator';
import { releaseAuthorityUnavailable } from '../common/guards/release-admission.guard';
import { verifyBootPolicy } from './boot-policy-verifier.helper';
import { selectProfile } from './profile-selector.helper';
import {
  RELEASE_AUTHORITY_ADMISSION,
  RELEASE_AUTHORITY_BOOT,
  catalogueOperationIdForRoute,
  selectionContextAtIngress,
  type ReleaseAuthorityAdmission,
  type ReleaseAuthorityBootSource,
} from './release-authority-gate.helper';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import { deploymentTargetKey } from './release-authority.types';

type GateRequest = {
  method?: string;
  route?: { path?: string };
  [RELEASE_AUTHORITY_ADMISSION]?: ReleaseAuthorityAdmission;
};

/**
 * ADR-007 section 7 operation gate (INV-AUTHZ-043), consulted by the global
 * ReleaseAdmissionGuard in a release-restricted runtime for every non-probe
 * route. It admits only when: the boot policy verifies against its installed
 * anchor; the handler's catalogue operation id is in the deployed catalogue;
 * exactly one manifest is selected from trusted state; and that manifest
 * enables the operation. Durable state is read on every call (no positive
 * cache); the admission generation is recorded for the first-byte recheck.
 * Every refusal is the single registered RELEASE_AUTHORITY_UNAVAILABLE
 * response and logs only a reason code (CLAUDE.md rule 8).
 */
@Injectable()
export class ReleaseAuthorityGate implements ReleaseOperationAdmitter {
  private readonly logger = new Logger(ReleaseAuthorityGate.name);

  constructor(
    private readonly store: ReleaseAuthorityStore,
    @Inject(RELEASE_AUTHORITY_BOOT) private readonly boot: ReleaseAuthorityBootSource,
  ) {}

  async admitRestricted(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return this.deny('NON_HTTP_TRANSPORT');
    const request = context.switchToHttp().getRequest<GateRequest>();
    const { policy_bytes, anchor_digest, observation, catalogue, target } = this.boot;
    const verdict = verifyBootPolicy(policy_bytes, anchor_digest, observation);
    if (!verdict.ok) return this.deny(verdict.findings[0] ?? 'BOOT_POLICY_INVALID');
    if (!catalogue || !target) return this.deny('DEPLOYMENT_IDENTITY_UNKNOWN');
    const operationId = catalogueOperationIdForRoute(request.method, request.route?.path);
    if (!operationId || !catalogue.ids.has(operationId)) return this.deny('NOT_CATALOGUED');
    const targetKey = deploymentTargetKey(target);
    const now = new Date();
    let snapshot;
    try {
      snapshot = await this.store.snapshot(targetKey, now);
    } catch {
      return this.deny('AUTHORITY_STORE_UNAVAILABLE');
    }
    const selection = selectProfile(selectionContextAtIngress(targetKey, now, request), snapshot.manifests);
    if (!selection.selected) return this.deny(selection.reason);
    if (!selection.manifest.enabled_operations.includes(operationId)) return this.deny('NOT_ENABLED');
    request[RELEASE_AUTHORITY_ADMISSION] = {
      target_key: targetKey,
      manifest_digest: selection.manifest.manifest_digest,
      generation: snapshot.generation,
    };
    return true;
  }

  /**
   * ADR-007 section 7: immediately before the first response byte, the
   * durable generation must still equal the admission generation; otherwise
   * the result is discarded. Unknown or unreadable state discards too.
   */
  async recheckBeforeFirstByte(request: GateRequest): Promise<void> {
    const admission = request[RELEASE_AUTHORITY_ADMISSION];
    if (!admission) return;
    let current: bigint;
    try {
      current = await this.store.generation(admission.target_key);
    } catch {
      this.deny('AUTHORITY_STORE_UNAVAILABLE');
      return;
    }
    if (current !== admission.generation) this.deny('FENCE_ADVANCED');
  }

  private deny(reason: string): never {
    this.logger.warn(`release_authority_denied_total{reason=${reason.split(':')[0]}}`);
    throw releaseAuthorityUnavailable();
  }
}
