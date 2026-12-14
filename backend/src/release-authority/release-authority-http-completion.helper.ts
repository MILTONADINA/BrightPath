/** Post-guard HTTP completion: resolve the real execution and its exact control binding. */
import type { ExecutionContext } from '@nestjs/common';
import type { ReleaseAuthorityStore } from './release-authority-store.service';
import type { ControlPlanePrerequisiteAdmission } from './control-plane-prerequisite-admission.helper';
import { prerequisiteFailure } from './control-plane-boot-admission.helper';
import {
  EXECUTION_IDENTITY_UNRESOLVED,
  RELEASE_AUTHORITY_ADMISSION,
  usesRawResponse,
  type ReleaseAuthorityAdmission,
  type ReleaseAuthorityBootSource,
} from './release-authority-gate.helper';
import {
  resolveExecutionBoundary,
  type ResolvedExecution,
} from './release-authority-execution-boundary.helper';

export type GateRequest = {
  method?: string;
  route?: { path?: string };
  user?: { tenant_id?: unknown; school_id?: unknown };
  [RELEASE_AUTHORITY_ADMISSION]?: ReleaseAuthorityAdmission;
};

export async function completeHttpAdmission(
  boot: ReleaseAuthorityBootSource,
  context: ExecutionContext,
  provisional: ReleaseAuthorityAdmission,
  decide: (
    operationId: string,
    raw: boolean,
    execution: ResolvedExecution,
  ) => Promise<ReleaseAuthorityAdmission>,
  deny: (reason: string) => never,
  prerequisites?: ControlPlanePrerequisiteAdmission,
): Promise<ReleaseAuthorityAdmission> {
  const execution = await resolveExecutionBoundary(
    boot.execution,
    context.getHandler(),
    context.switchToHttp().getRequest<object>(),
  ).catch(() => deny(EXECUTION_IDENTITY_UNRESOLVED));
  if (
    execution.definition.kind !== 'HTTP' ||
    execution.definition.operation_id !== provisional.operation_id
  )
    deny('BINDING_MISMATCH');
  const admission = await decide(
    provisional.operation_id,
    usesRawResponse(context.getClass(), context.getHandler()),
    execution,
  );
  if (
    admission.control_operation &&
    !(await prerequisites
      ?.acceptsOperation(context, admission.operation_id)
      .catch((error: unknown) => prerequisiteFailure(error, deny)))
  )
    deny('BINDING_MISMATCH');
  return admission;
}

/** Safe responses remain fenced even when their authority is boot-only. */
export async function recheckAdmissionFence(
  admission: ReleaseAuthorityAdmission | undefined,
  store: Pick<ReleaseAuthorityStore, 'generation'>,
  deny: (reason: string) => never,
): Promise<void> {
  if (!admission) return;
  if (admission.manifest_digest === null && !admission.control_operation)
    deny('COHORT_UNRESOLVED');
  let current: bigint;
  try {
    current = await store.generation(admission.target_key);
  } catch {
    deny('AUTHORITY_STORE_UNAVAILABLE');
  }
  if (current !== admission.generation) deny('FENCE_ADVANCED');
}
