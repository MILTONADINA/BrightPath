/** INV-AUTHZ-156: machine-only control-plane cases use real practice installation. */
import { HttpException } from '@nestjs/common';
import { BFF_COOKIE } from '../../auth/bff-http-policy.helper';
import { DomainException } from '../errors/domain.exception';
import { MachineCredentialBoundaryGuard } from '../guards/machine-credential-boundary.guard';
import { generatePractice } from '../../release-authority/testing/practice-generated-root.fixtures';
import { startReleaseAuthorityDb } from '../../release-authority/testing/release-authority-pglite.fixtures';
import { createProductionBootProbe } from '../../release-authority/production-boot-probe.helper';
import { installProductionBoot } from '../../release-authority/production-boot-policy.loader';
import { ReleaseAuthorityBootInstallationStore } from '../../release-authority/release-authority-boot-installation.service';
import { ReleaseAuthorityGate } from '../../release-authority/release-authority-gate.service';
import { ReleaseAuthorityStore } from '../../release-authority/release-authority-store.service';
import { uninstalledBootSource } from '../../release-authority/release-authority-gate.helper';
import {
  routeContext,
  type CompiledRoute,
} from './app-module-routes.spec-helper';

export async function createSchedulerAuthorityMatrix() {
  const practice = generatePractice(
    'practice-scheduler-g33',
    'practice-local',
    'v3',
  );
  const db = await startReleaseAuthorityDb();
  const probe = await createProductionBootProbe(practice.env, db.prisma, {
    artifactRoot: practice.artifact_root,
  });
  const installed = await installProductionBoot(
    practice.env,
    probe,
    new ReleaseAuthorityBootInstallationStore(db.prisma),
  );
  expect(installed.findings).toEqual([]);
  const boot = { ...installed.source };
  const gate = new ReleaseAuthorityGate(
    new ReleaseAuthorityStore(db.prisma),
    boot,
  );
  const credential = new MachineCredentialBoundaryGuard();
  return {
    stop: () => db.stop(),
    run: async (route: CompiledRoute) => {
      const saved = process.env.CRON_SECRET;
      process.env.CRON_SECRET = 'test-token-1';
      Object.assign(boot, installed.source);
      const decide = async (
        headers: Record<string, string>,
        selectors: object = {},
      ) => {
        const request = { headers, rawHeaders: [], ...selectors };
        const context = routeContext(route, request);
        try {
          await gate.admitRestricted(context);
          credential.canActivate(context);
          await gate.completeAdmission(context);
          expect(request).not.toHaveProperty('organizationScope');
          return 'ADMIT';
        } catch (error) {
          if (error instanceof DomainException)
            return `${error.getStatus()} ${error.code}`;
          if (error instanceof HttpException) return `${error.getStatus()}`;
          throw error;
        }
      };
      const headers = { authorization: 'Bearer test-token-1' };
      try {
        const positive = await decide(headers);
        const sibling = await decide(headers, {
          query: { tenant_id: 'tenant-b', school_id: 'school-a2' },
          body: { tenant_id: 'tenant-b' },
        });
        // Human/browser credentials, foreign or impersonated, never replace the exact machine credential.
        const foreignTenant = await decide(
          { authorization: 'Bearer test-token-2' },
          { user: { tenant_id: 'tenant-b' } },
        );
        const impersonated = await decide({
          ...headers,
          cookie: `${BFF_COOKIE}=test-session-1`,
        });
        const beforeRevocation = await decide(headers);
        Object.assign(boot, uninstalledBootSource());
        const afterRevocation = await decide(headers);
        return {
          positive,
          sibling,
          foreignTenant,
          impersonated,
          beforeRevocation,
          afterRevocation,
        };
      } finally {
        Object.assign(boot, installed.source);
        if (saved === undefined) delete process.env.CRON_SECRET;
        else process.env.CRON_SECRET = saved;
      }
    },
  };
}
