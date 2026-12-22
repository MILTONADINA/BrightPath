import { type Type } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { ReleaseOperationGuard } from '../../common/guards/release-operation.guard';
import { ReleaseCatalogueAdmissionService } from '../../release-catalogue/release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from '../../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../../release-catalogue/release-catalogue.tokens';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { ReleaseDisableStateService } from '../../release-control/release-disable-state.service';

/** The request a route handler reads, as the HTTP context hands it over. */
export function requestOf(user: Record<string, unknown>): AuthenticatedRequest {
  return new ExecutionContextHost([{ user }])
    .switchToHttp()
    .getRequest<AuthenticatedRequest>();
}

/** What the release guard answers for one handler in a production runtime. */
export async function releaseRuntimeVerdict(
  controller: Type<object>,
  handler: () => unknown,
): Promise<boolean> {
  const moduleRef = await Test.createTestingModule({
    providers: [
      Reflector,
      ReleaseOperationGuard,
      ReleaseCatalogueGateService,
      {
        provide: RELEASE_CATALOGUE_ENTRIES_TOKEN,
        useValue: RELEASE_CATALOGUE_ENTRIES,
      },
      { provide: ReleaseCatalogueAdmissionService, useValue: {} },
      {
        provide: ReleaseDisableStateService,
        useValue: { isDisabledFresh: () => Promise.resolve(false) },
      },
    ],
  }).compile();
  const context = new ExecutionContextHost([{}], controller, handler);
  context.setType('http');
  const saved = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    return await moduleRef.get(ReleaseOperationGuard).canActivate(context);
  } finally {
    process.env.NODE_ENV = saved;
  }
}
