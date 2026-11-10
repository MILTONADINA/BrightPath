import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { WORKFLOW_TRANSITION_KEY } from '../decorators/workflow-transition.decorator';
import { WorkflowTransitionService } from '../workflow-contract/workflow-transition.service';
import {
  isReleaseRestrictedRuntime,
  releaseAuthorityUnavailable,
} from './release-admission.guard';

export const WORKFLOW_CONTRACT_VERSION_HEADER = 'x-workflow-contract-version';

/**
 * Handler guard derived from the transition contract (FR-006(a), FR-007).
 * Acts only on handlers bound with `@WorkflowTransition(...)`: the binding must
 * resolve to a published contract entry, and an optional version PIN header
 * must name a published version. The header is a pin, never authority.
 *
 * FR-003: ReleaseAdmissionGuard stays an additional admission condition. A
 * bound operation in a release-restricted runtime is refused with the same
 * release-authority response; no flag or role label can satisfy it.
 */
@Injectable()
export class WorkflowTransitionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly transitions: WorkflowTransitionService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const transitionId = this.reflector.getAllAndOverride<string | undefined>(
      WORKFLOW_TRANSITION_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (transitionId === undefined) return true;
    if (isReleaseRestrictedRuntime(process.env))
      throw releaseAuthorityUnavailable();

    const request = context.switchToHttp().getRequest<Request>();
    const pinned = request.headers[WORKFLOW_CONTRACT_VERSION_HEADER];
    this.transitions.assertBound(
      transitionId,
      Array.isArray(pinned) ? pinned[0] : pinned,
    );
    return true;
  }
}
