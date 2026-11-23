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
import { installProductionBoot } from './production-boot-policy.loader';
import {
  createProductionBootProbe,
  type ProductionProbeOptions,
} from './production-boot-probe.helper';
import type { BootInstallationRecorder } from './release-authority-boot-installation.service';
import type { ReleaseAuthorityBootSource } from './release-authority-gate.helper';

const logger = new Logger('ReleaseAuthorityBoot');

export async function bootReleaseAuthority(
  prisma: Pick<PrismaService, '$queryRaw'>,
  recorder: BootInstallationRecorder,
  env: Readonly<Record<string, string | undefined>> = process.env,
  options: ProductionProbeOptions = {},
): Promise<ReleaseAuthorityBootSource> {
  const probe = await createProductionBootProbe(env, prisma, options);
  const { source, findings } = await installProductionBoot(
    env,
    probe,
    recorder,
  );
  // Finding codes only; never paths, digests or key material.
  if (findings.length > 0)
    logger.log(
      `release_authority_boot_uninstalled{finding=${findings[0].split(':')[0]}}`,
    );
  return source;
}
