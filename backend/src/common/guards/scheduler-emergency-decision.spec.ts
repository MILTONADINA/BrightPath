/** INV-AUTHZ-028 / INV-AUTHZ-156: emergency refusal precedes HTTP admission. */
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { JobQueueController } from '../../queues/job-queue.controller';
import { PrismaService } from '../../prisma/prisma.service';
import { ReleaseCatalogueGateService } from '../../release-catalogue/release-catalogue-gate.service';
import { ReleaseDisableStateService } from '../../release-control/release-disable-state.service';
import { CronOperationAdmissionGuard } from './cron-operation-admission.guard';
import { ReleaseOperationGuard } from './release-operation.guard';

const saved = { ...process.env };
beforeEach(() => {
  process.env.NODE_ENV = 'production';
});
afterEach(() => {
  process.env = { ...saved };
});

it.each(['enabled', 'disabled', 'unreadable', 'local'] as const)(
  'the real HTTP emergency decision checks %s state without a positive cache',
  async (state) => {
    let enabled = true;
    const read = jest.fn(async () => {
      if (!enabled && state === 'unreadable')
        throw new Error('test state unavailable');
      return { emergency_disabled: !enabled && state === 'disabled' };
    });
    const typed = jest.fn(() => true);
    const module = await Test.createTestingModule({
      providers: [
        ReleaseDisableStateService,
        ReleaseOperationGuard,
        Reflector,
        {
          provide: PrismaService,
          useValue: { release_control_state: { findUnique: read } },
        },
        {
          provide: ReleaseCatalogueGateService,
          useValue: { isCompiledTypedOperation: typed },
        },
      ],
    }).compile();
    const context = new ExecutionContextHost(
      [{ method: 'GET' }, {}],
      JobQueueController,
      JobQueueController.prototype.drain,
    );
    try {
      const guard = module.get(ReleaseOperationGuard);
      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(read).toHaveBeenCalledTimes(1);
      expect(typed).toHaveBeenCalledTimes(1);
      enabled = false;
      if (state === 'local')
        module.get(ReleaseDisableStateService).disableLocally();
      if (state === 'enabled') {
        await expect(guard.canActivate(context)).resolves.toBe(true);
        expect(typed).toHaveBeenCalledTimes(2);
      } else {
        await expect(guard.canActivate(context)).rejects.toMatchObject({
          code: 'RELEASE.AUTHORITY.UNAVAILABLE',
        });
        expect(typed).toHaveBeenCalledTimes(1);
      }
      expect(read).toHaveBeenCalledTimes(state === 'local' ? 1 : 2);
    } finally {
      await module.close();
    }
  },
);

it('a scheduled HTTP handler without private ingress attestation cannot use legacy cron admission', () => {
  const context = new ExecutionContextHost(
    [{ method: 'GET' }, {}],
    JobQueueController,
    JobQueueController.prototype.drain,
  );
  expect(() =>
    new CronOperationAdmissionGuard(new Reflector()).canActivate(context),
  ).toThrow(expect.objectContaining({ code: 'RELEASE.OPERATION.DISABLED' }));
});
