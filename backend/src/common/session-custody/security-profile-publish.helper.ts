import type { PrismaService } from '../../prisma/prisma.service';
import {
  applyOnce,
  auditPlatformRecord,
  intentDigest,
  refuseSelfApproval,
  versionRefusal,
} from '../security-content/governed-record.helper';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { weakenedSettings } from './security-profile-strength.helper';
import {
  parseSecurityProfileParameters,
  type SecurityProfileVersion,
} from './security-profile.helper';
import { SecurityProfileVersionService } from './security-profile-version.service';

const FAMILY = 'platform.security_profile';

export interface SecurityProfilePublication {
  intent_id: string;
  reason: string;
  acknowledged_weakenings?: string[];
}

const stale = () =>
  versionRefusal(
    'STALE',
    'A newer version was published after this draft was written; draft again',
  );
const alreadyPublished = () =>
  versionRefusal('ALREADY_PUBLISHED', 'This draft has already been published');

/** The newest version row of a profile, or null. */
export function latestProfileRow(
  db: Pick<PrismaService, 'security_profile_versions'>,
  profileId: string,
) {
  return db.security_profile_versions.findFirst({
    where: { profile_id: profileId },
    orderBy: { version: 'desc' },
  });
}

/** Admits nothing: every entry counts as added and any evidence age as older. */
const NOTHING: Parameters<typeof weakenedSettings>[1] = {
  parameters: { entries: {}, required_provider_features: [] },
  evidenceMaxAgeSeconds: 0,
};

/** What the deployment is bound to; `unreadable` when that cannot be loaded. */
interface BoundProfile {
  version: SecurityProfileVersion | null;
  unreadable: boolean;
}

async function boundProfile(
  reader: SecurityProfileVersionService,
): Promise<BoundProfile> {
  const env = process.env;
  const binding = SecurityProfileVersionService.bindingFromEnv(env);
  const version = binding ? await reader.loadBound(binding) : null;
  const configured = !!(
    env.SECURITY_PROFILE_ID || env.SECURITY_PROFILE_VERSION
  );
  return { version, unreadable: configured && !version };
}

/**
 * What a new version must not be weaker than: the newest version and, when this
 * deployment is bound to the same profile, the bound one. A row that fails the
 * closed schema, or a binding that cannot be loaded, admits nothing.
 */
async function weakenedAgainstInForce(
  db: Pick<PrismaService, 'security_profile_versions'>,
  bound: BoundProfile,
  profileId: string,
  next: Parameters<typeof weakenedSettings>[0],
): Promise<string[]> {
  const latest = await latestProfileRow(db, profileId);
  const baselines = bound.unreadable ? [NOTHING] : [];
  if (latest) {
    const parsed = parseSecurityProfileParameters(latest.parameters);
    baselines.push({
      parameters: parsed.ok ? parsed.parameters : NOTHING.parameters,
      evidenceMaxAgeSeconds: latest.evidence_max_age_seconds,
    });
  }
  // A new profile id has no version of its own: it must not be a way around
  // the comparison, so it is held to what this deployment is bound to.
  if (bound.version && (!latest || bound.version.profileId === profileId)) {
    baselines.push(bound.version);
  }
  return [
    ...new Set(baselines.flatMap((current) => weakenedSettings(next, current))),
  ];
}

/**
 * Approve one draft: append the security_profile_versions row and the
 * publication fact in one transaction. The caller has already been checked
 * against the platform operator port.
 */
export function publishSecurityProfile(
  prisma: PrismaService,
  reader: SecurityProfileVersionService,
  approverId: string,
  draftId: string,
  body: SecurityProfilePublication,
  now: Date,
) {
  const acknowledged = [...new Set(body.acknowledged_weakenings ?? [])].sort();
  const digest = intentDigest('security-profile.publish', {
    actor: approverId,
    draft: draftId,
    reason: body.reason,
    acknowledged,
  });
  const publications = prisma.security_profile_version_publications;
  return applyOnce({
    digest,
    find: () =>
      publications.findFirst({ where: { intent_id: body.intent_id } }),
    collided: async () => {
      throw (await publications.findFirst({ where: { draft_id: draftId } }))
        ? alreadyPublished()
        : stale();
    },
    effect: async () => {
      // Read before the transaction: the reader uses its own connection.
      const bound = await boundProfile(reader);
      return prisma.$transaction(async (tx) => {
        const draft = await tx.security_profile_version_drafts.findFirst({
          where: { id: draftId },
        });
        if (!draft) {
          throw new DomainException(
            ErrorCode.SECURITY_RECORD_NOT_FOUND,
            'Security record not found',
          );
        }
        refuseSelfApproval(draft.drafted_by, approverId, FAMILY);
        const prior = await tx.security_profile_version_publications.findFirst({
          where: { draft_id: draftId },
        });
        if (prior) throw alreadyPublished();
        const latest = await latestProfileRow(tx, draft.profile_id);
        if ((latest?.version ?? 0) !== draft.base_version) throw stale();
        const parsed = parseSecurityProfileParameters(draft.parameters);
        if (!parsed.ok) {
          throw versionRefusal('INVALID', 'The draft no longer parses', {
            errors: parsed.errors,
          });
        }
        const weakened = await weakenedAgainstInForce(
          tx,
          bound,
          draft.profile_id,
          {
            parameters: parsed.parameters,
            evidenceMaxAgeSeconds: draft.evidence_max_age_seconds,
          },
        );
        if (weakened.some((setting) => !acknowledged.includes(setting))) {
          throw versionRefusal(
            'WEAKENING_UNACKNOWLEDGED',
            'This version is weaker than the one in force; name every weakened setting',
            { weakened_settings: weakened },
          );
        }
        const version = draft.base_version + 1;
        await tx.security_profile_versions.create({
          data: {
            profile_id: draft.profile_id,
            version,
            parameters: draft.parameters as object,
            evidence_max_age_seconds: draft.evidence_max_age_seconds,
            approved_by: approverId,
            approved_at: now,
            supersedes: latest?.id ?? null,
          },
        });
        const publication =
          await tx.security_profile_version_publications.create({
            data: {
              draft_id: draft.id,
              drafted_by: draft.drafted_by,
              approved_by: approverId,
              profile_id: draft.profile_id,
              version,
              weakened_settings: weakened,
              reason: body.reason,
              intent_id: body.intent_id,
              request_digest: digest,
              published_at: now,
            },
          });
        await auditPlatformRecord(
          tx,
          approverId,
          'security_profile.published',
          'SecurityProfileVersionPublication',
          publication.id,
        );
        return publication;
      });
    },
  });
}
