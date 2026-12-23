import { ServiceUnavailableException, type Type } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { ReleaseCatalogueAdmissionService } from '../../release-catalogue/release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from '../../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../../release-catalogue/release-catalogue.tokens';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';

/** The request a route handler reads, as the HTTP context hands it over. */
export function requestOf(user: Record<string, unknown>): AuthenticatedRequest {
  return new ExecutionContextHost([{ user }])
    .switchToHttp()
    .getRequest<AuthenticatedRequest>();
}

/**
 * What a production runtime refuses for one handler while no manifest admits
 * its operation: the answer of the global ReleaseAdmissionGuard, and what the
 * catalogue gate says of the exact compiled binding.
 */
export async function releaseRuntimeRefusal(
  controller: Type<object>,
  handler: () => unknown,
) {
  const moduleRef = await Test.createTestingModule({
    providers: [
      ReleaseCatalogueGateService,
      {
        provide: RELEASE_CATALOGUE_ENTRIES_TOKEN,
        useValue: RELEASE_CATALOGUE_ENTRIES,
      },
      {
        provide: ReleaseCatalogueAdmissionService,
        useValue: {
          admittedOperationIds: () => Promise.resolve(new Set<string>()),
        },
      },
    ],
  }).compile();
  const context = new ExecutionContextHost([{}], controller, handler);
  context.setType('http');
  const { binding, verdict } = await moduleRef
    .get(ReleaseCatalogueGateService)
    .evaluate(context);
  const admission = () =>
    new ReleaseAdmissionGuard(new Reflector()).canActivate(context);
  const saved = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  try {
    expect(admission).toThrow(ServiceUnavailableException);
  } finally {
    process.env.NODE_ENV = saved;
  }
  return { binding, verdict };
}
