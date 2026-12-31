/**
 * FR-005 (BP-RELEASE-AC-001): the device, service and integration-change
 * controllers answer every route with the disabled-operation response, in every
 * runtime. it-support-fr-005.spec.ts covers the ticket controller.
 */
import { CanActivate, Type } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { IctDevicesReleaseGuard } from './devices/ict-devices-release.guard';
import { IctDevicesController } from './devices/ict-devices.controller';
import { IctIntegrationChangesController } from './integration-changes/ict-integration-changes.controller';
import { IctReleaseAuthorityGuard } from './services/ict-release-authority.guard';
import { IctServicesController } from './services/ict-services.controller';

type Guard = new (reflector: Reflector) => CanActivate;
type Case = [string, Type<object>, Guard];

const CONTROLLERS: Case[] = [
  ['devices', IctDevicesController, IctDevicesReleaseGuard],
  ['services', IctServicesController, IctReleaseAuthorityGuard],
  [
    'integration changes',
    IctIntegrationChangesController,
    IctReleaseAuthorityGuard,
  ],
];

describe('feature 20 BP-RELEASE-AC-001 FR-005 every other ICT controller is dark', () => {
  it.each(CONTROLLERS)('%s', (_name, controller, releaseGuard) => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      controller,
    ) as unknown[];
    // First, so no session or capability check runs for a disabled route.
    expect(guards[0]).toBe(releaseGuard);

    const prototype = controller.prototype as Record<string, () => unknown>;
    const handlers = Object.getOwnPropertyNames(prototype).filter(
      (name) => name !== 'constructor',
    );
    expect(handlers.length).toBeGreaterThan(0);
    const guard = new releaseGuard(new Reflector());
    for (const name of handlers) {
      const context = new ExecutionContextHost([], controller, prototype[name]);
      expect(() => guard.canActivate(context)).toThrow(
        expect.objectContaining({ status: 404 }),
      );
    }
  });
});
