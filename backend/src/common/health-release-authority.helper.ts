/**
 * ADR-007 §2 / RELEASE-AUTH-AC-005, INV-AUTHZ-028: detailed readiness reports
 * the release-authority state this deployment actually holds. It is measured,
 * never assumed: the same loader that installs the boot source at boot runs
 * again read-only, and the verified candidate counts as installed only when
 * the durable record already holds that exact receipt as the current
 * installation for the target (D-AC12-5/D-AC12-8). Nothing here writes, admits
 * or widens anything; a runtime that does not restrict product traffic has no
 * installation to report and stays as ready as it was before.
 */
import type { PrismaService } from '../prisma/prisma.service';
import type { BootInstallationCandidate } from '../release-authority/boot-installation-receipt.helper';
import { installProductionBoot } from '../release-authority/production-boot-policy.loader';
import {
  createProductionBootProbe,
  type ProductionProbeOptions,
} from '../release-authority/production-boot-probe.helper';
import { isInstalledBootSource } from '../release-authority/release-authority-profile-read.helper';
import {
  decideBootInstallation,
  type BootInstallationRecorder,
} from '../release-authority/release-authority-boot-installation.service';
import { isReleaseRestrictedRuntime } from './guards/release-admission.guard';

type Env = Readonly<Record<string, string | undefined>>;

/** The one readiness code for any unavailable TCB component. */
export const TCB_COMPONENT_UNAVAILABLE = 'TCB_COMPONENT_UNAVAILABLE';

/** No installation exists because this runtime does not restrict product traffic. */
export const RELEASE_AUTHORITY_NOT_ENFORCED = 'RELEASE_AUTHORITY_NOT_ENFORCED';

/** Verified but not durably recorded (the loader's own install-phase code). */
const BOOT_RECEIPT_INSTALLATION_UNRECORDED =
  'BOOT_RECEIPT_INSTALLATION_UNRECORDED';

/** A measurement fault, never an error message, a path or a digest. */
const PRODUCTION_BOOT_OBSERVATION_UNAVAILABLE =
  'PRODUCTION_BOOT_OBSERVATION_UNAVAILABLE';

export type ReleaseAuthorityInstallation =
  { installed: true } | { installed: false; finding: string };

/** The only durable state and clock source readiness needs from Prisma. */
export type ReleaseAuthorityReadinessPrisma = Pick<
  PrismaService,
  '$queryRaw'
> & {
  release_authority_boot_installations: Pick<
    PrismaService['release_authority_boot_installations'],
    'findUnique' | 'findFirst'
  >;
};

const ROW_COLUMNS = {
  target_key: true,
  anti_rollback_version: true,
  idempotency_key: true,
  receipt_digest: true,
} as const;

/**
 * A recorder that records nothing: the verified candidate is "installed" only
 * when the durable anti-rollback record already REPLAYs it. An INSERT decision
 * means the receipt was never installed, so readiness refuses instead of
 * completing the installation it is supposed to observe.
 */
function recordedInstallation(
  prisma: ReleaseAuthorityReadinessPrisma,
): BootInstallationRecorder {
  return {
    async record(candidate: BootInstallationCandidate) {
      try {
        const rows = prisma.release_authority_boot_installations;
        const sameKey = await rows.findUnique({
          where: { idempotency_key: candidate.idempotency_key },
          select: ROW_COLUMNS,
        });
        const highest = await rows.findFirst({
          where: { target_key: candidate.target_key },
          orderBy: { anti_rollback_version: 'desc' },
          select: ROW_COLUMNS,
        });
        const decision = decideBootInstallation(candidate, sameKey, highest);
        return decision.ok && decision.action === 'REPLAY'
          ? { ok: true, replay: true }
          : { ok: false, findings: [BOOT_RECEIPT_INSTALLATION_UNRECORDED] };
      } catch {
        // Unreadable durable state never reports readiness.
        return { ok: false, findings: ['BOOT_RECEIPT_RECORD_UNAVAILABLE'] };
      }
    },
  };
}

/**
 * Map the verifier's per-component codes onto one readiness code. The verifier
 * keeps naming the defect it found and the component it found it on; readiness
 * reports the component, because a caller without the policy cannot act
 * differently on "missing" and "corrupted" and the deployment is down either
 * way. Any other finding is passed through verbatim (all of them are codes:
 * no digest, key material, path or tenant identifier reaches the response).
 */
export function unavailableComponentFinding(
  findings: readonly string[],
): string | null {
  for (const finding of findings) {
    const match =
      /^TCB_COMPONENT_(?:MISSING|CORRUPTED):([A-Z][A-Z0-9_]*)$/.exec(finding);
    if (match) return `${TCB_COMPONENT_UNAVAILABLE}:${match[1]}`;
  }
  return null;
}

/**
 * Run the boot loader read-only against this deployment's protected inputs.
 * Installed means: the pinned policy verified against its separately installed
 * anchor, every one of the eight TCB component digests matched the bytes this
 * process runs, the boot-installation receipt verified, the measured build
 * identity matched, and the durable record holds that receipt as current.
 */
export async function measureReleaseAuthorityInstallation(
  prisma: ReleaseAuthorityReadinessPrisma,
  env: Env = process.env,
  options: ProductionProbeOptions = {},
): Promise<ReleaseAuthorityInstallation> {
  if (!isReleaseRestrictedRuntime(env))
    return { installed: false, finding: RELEASE_AUTHORITY_NOT_ENFORCED };
  try {
    const probe = await createProductionBootProbe(env, prisma, options);
    const { source, findings } = await installProductionBoot(
      env,
      probe,
      recordedInstallation(prisma),
    );
    if (findings.length === 0 && isInstalledBootSource(source))
      return { installed: true };
    return {
      installed: false,
      finding:
        unavailableComponentFinding(findings) ??
        findings[0] ??
        BOOT_RECEIPT_INSTALLATION_UNRECORDED,
    };
  } catch {
    return {
      installed: false,
      finding: PRODUCTION_BOOT_OBSERVATION_UNAVAILABLE,
    };
  }
}
