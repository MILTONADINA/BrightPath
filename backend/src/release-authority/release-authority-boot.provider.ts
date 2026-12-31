/**
 * ADR-007 §2 / RELEASE-AUTH-AC-012 / D-AC12-5: the RELEASE_AUTHORITY_BOOT
 * factory. Measures the running build with the production probe, then lets
 * `installProductionBoot` verify the pinned policy, the boot-installation
 * receipt and the build identity and record the installation durably. Only a
 * fully verified, recorded receipt yields an installed source; any refusal
 * leaves the source UNINSTALLED, which denies every product operation.
 */
import { Logger } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { practiceStackMarked } from './practice-release-stack.helper';
import { installProductionBoot } from './production-boot-policy.loader';
import {
  createProductionBootProbe,
  type ProductionProbeOptions,
} from './production-boot-probe.helper';
import type { BootInstallationRecorder } from './release-authority-boot-installation.service';
import {
  installExecutionRegistry,
  type ExecutionRegistryWiring,
} from './release-authority-execution-registry.helper';
import type { ReleaseAuthorityBootSource } from './release-authority-gate.helper';

const logger = new Logger('ReleaseAuthorityBoot');

/**
 * The one boot log line. Finding codes and the stack namespace only; never
 * paths, digests or key material. An installed practice stack says so: it is
 * evidence only and never satisfies RELEASE-AUTH-AC-012, and an operator must
 * be able to read back which namespace booted. A marked runtime installs only
 * a practice policy (the loader refuses every other combination), so the
 * marker is enough to name the stack once the installation has no finding.
 */
export function bootLogLine(
  findings: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
): string {
  if (findings.length > 0)
    return `release_authority_boot_uninstalled{finding=${findings[0].split(':')[0]}}`;
  return practiceStackMarked(env)
    ? 'release_authority_boot_installed{stack=practice,evidence_only=true}'
    : 'release_authority_boot_installed{stack=production}';
}

export async function bootReleaseAuthority(
  prisma: Pick<PrismaService, '$queryRaw'>,
  recorder: BootInstallationRecorder,
  env: Readonly<Record<string, string | undefined>> = process.env,
  options: ProductionProbeOptions = {},
  execution?: ExecutionRegistryWiring,
): Promise<ReleaseAuthorityBootSource> {
  const probe = await createProductionBootProbe(env, prisma, options);
  const { source, findings } = await installProductionBoot(
    env,
    probe,
    recorder,
  );
  // Stage two exists only for a fully verified installation. An uninstalled
  // source keeps no handler declarations, so every product operation refuses.
  if (findings.length === 0 && execution)
    installExecutionRegistry(
      source,
      execution.entries,
      execution.controllers,
      execution.operators,
    );
  // Logged only when something was configured or installed: a build with no
  // release-authority material at all stays silent, as before.
  if (findings.length > 0 || source.policy_bytes !== null)
    logger.log(bootLogLine(findings, env));
  return source;
}
