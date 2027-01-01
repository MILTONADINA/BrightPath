import { LMS_APPROVER_FAMILIES } from '../lms-approver-families';
import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { scopeCoversOrganization } from '../../common/organization-scope.helper';
import {
  governanceOperation,
  LMS_GOVERNANCE_ADMISSION,
  LMS_GOVERNANCE_APPROVERS,
  LMS_GOVERNANCE_SOURCE,
  LMS_GOVERNANCE_STORAGE,
  type GovernanceActor,
  type GovernanceCommand,
  type GovernanceFamily,
  type GovernanceAdmissionPort,
  type GovernanceSourcePort,
  type NamedLmsApproverPort,
  type TransferPolicyPort,
} from './lms-governance.contract';
import {
  LMS_GOVERNANCE_STORE,
  sameIntent,
  type GovernanceStore,
} from './lms-governance-store.port';
import {
  nonempty,
  unavailable,
  validateGovernanceValues,
} from './lms-governance-validation.helper';

/** A1-A4: immutable versions with explicit withdrawal, never legacy-row adoption. */
@Injectable()
export class LmsGovernanceService {
  constructor(
    @Inject(LMS_GOVERNANCE_STORE) private readonly store: GovernanceStore,
    @Inject(LMS_GOVERNANCE_ADMISSION)
    private readonly admission: GovernanceAdmissionPort,
    @Inject(LMS_GOVERNANCE_SOURCE)
    private readonly sources: GovernanceSourcePort,
    @Inject(LMS_GOVERNANCE_APPROVERS)
    private readonly approvers: NamedLmsApproverPort,
    @Inject(LMS_GOVERNANCE_STORAGE)
    private readonly storage: TransferPolicyPort,
  ) {}

  /** Scope and release admission for one family operation; used by the readers. */
  async admitted(
    actor: GovernanceActor,
    family: GovernanceFamily,
    action: 'publish' | 'read',
  ) {
    if (
      !nonempty(actor.tenantId) ||
      !nonempty(actor.schoolId) ||
      !nonempty(actor.personId) ||
      !scopeCoversOrganization(actor.scope, actor.schoolId)
    )
      unavailable('GOVERNANCE_SCOPE_DENIED');
    const profile = await this.admission.current(
      actor.tenantId,
      actor.schoolId,
    );
    if (
      !profile ||
      !profile.operationIds.has(governanceOperation(family, action))
    )
      unavailable('RELEASE_OPERATION_NOT_AVAILABLE');
    return profile;
  }

  async publish(
    actor: GovernanceActor,
    command: GovernanceCommand,
    now = new Date(),
  ) {
    const profile = await this.admitted(actor, command.family, 'publish');
    if (
      !nonempty(command.intentId) ||
      !nonempty(command.sourceRef) ||
      !nonempty(command.reason) ||
      !Number.isSafeInteger(command.baseVersion) ||
      command.baseVersion < 0
    )
      unavailable('GOVERNANCE_REQUEST_INVALID');
    const approved = async (transaction?: Prisma.TransactionClient) => {
      if (
        command.family !== 'lms_capability_profile' &&
        !(await this.approvers.isNamedApprover(
          actor.schoolId,
          LMS_APPROVER_FAMILIES[command.family],
          actor.personId,
          transaction,
        ))
      )
        unavailable('NAMED_APPROVER_REQUIRED');
    };
    const approvable = async (transaction: Prisma.TransactionClient) => {
      await approved(transaction);
      await this.sources.assertApprovable(transaction, {
        tenantId: actor.tenantId,
        schoolId: actor.schoolId,
        family: command.family,
        sourceRef: command.sourceRef,
        personId: actor.personId,
        sessionId: actor.sessionId,
        baseVersion: command.baseVersion,
      });
    };
    await approved();
    const replay = await this.store.findIntent(actor, command.intentId);
    if (replay) {
      if (!sameIntent(replay, actor, command))
        unavailable('GOVERNANCE_INTENT_CONFLICT');
      return replay;
    }
    const loaded = await this.sources.load(
      actor.tenantId,
      actor.schoolId,
      command.sourceRef,
    );
    if (!loaded) unavailable('PUBLISHED_SOURCE_REQUIRED');
    const source = structuredClone(loaded);
    if (
      source.tenantId !== actor.tenantId ||
      source.schoolId !== actor.schoolId ||
      source.family !== command.family ||
      source.profileVersion !== profile.version ||
      source.artifactRef !== profile.artifactRef ||
      !nonempty(source.provenance) ||
      !nonempty(source.subjectId) ||
      !Number.isFinite(now.getTime()) ||
      !(source.effectiveFrom <= now && now < source.effectiveTo) ||
      !(await this.sources.isCurrent(
        actor.tenantId,
        actor.schoolId,
        command.sourceRef,
      ))
    )
      unavailable('GOVERNANCE_SOURCE_STALE');
    if (
      command.family !== 'lms_capability_profile' &&
      source.subjectId === actor.personId
    )
      unavailable('GOVERNANCE_SELF_APPROVAL_DENIED');
    await validateGovernanceValues(source, profile, this.storage);
    return this.store.append(
      actor,
      command,
      {
        tenant_id: actor.tenantId,
        organization_id: actor.schoolId,
        family: command.family,
        version_no: command.baseVersion + 1,
        intent_id: command.intentId,
        source_ref: command.sourceRef,
        actor_id: actor.personId,
        subject_id: source.subjectId,
        reason: command.reason,
        profile_version: source.profileVersion,
        artifact_ref: source.artifactRef,
        provenance: source.provenance,
        state: source.state,
        effective_from: source.effectiveFrom,
        effective_to: source.effectiveTo,
        values: source.values,
        operation_id: governanceOperation(command.family, 'publish'),
      },
      approvable,
    );
  }

  /** Latest-first: an expired or withdrawn latest version never resurrects an older one. */
  async current(
    actor: GovernanceActor,
    family: GovernanceFamily,
    now = new Date(),
  ) {
    const profile = await this.admitted(actor, family, 'read');
    const row = await this.store.current(actor, family);
    if (!row) unavailable('GOVERNANCE_POLICY_NOT_PUBLISHED');
    if (
      row.state !== 'published' ||
      row.profile_version !== profile.version ||
      row.artifact_ref !== profile.artifactRef ||
      !(row.effective_from <= now && now < row.effective_to) ||
      !(await this.sources.isCurrent(
        actor.tenantId,
        actor.schoolId,
        row.source_ref,
      ))
    )
      unavailable('GOVERNANCE_VERSION_NOT_AVAILABLE');
    return row;
  }
}
