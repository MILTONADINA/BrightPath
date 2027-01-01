/**
 * Feature 30 FR-051 / FR-063: the check the manifest transition route calls
 * with its target. The person who admitted the manifest and everyone who
 * drafted it are its drafters, read from the stored control-plane records; an
 * unknown or unreadable one refuses. Its own class, so only a caller of this
 * check reaches the manifest table.
 */
import { Injectable } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import type { RoleGrantClient } from './role-grant.resolver';
import { operatorReleaseDecision } from './operator-release-decision.helper';
import { AuthoritySourceResolver } from './authority-source.resolver';

@Injectable()
export class ManifestTransitionAuthority {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sources: AuthoritySourceResolver,
  ) {}

  async transitionGranted(
    personId: string,
    manifestId: string,
    tx?: RoleGrantClient,
  ): Promise<boolean> {
    const drafterId = await this.drafterOf(personId, manifestId);
    const capability = 'release.manifest.transition';
    const question = { capability, personId, drafterId, tx, records: !tx };
    return operatorReleaseDecision(await this.sources.decide(question));
  }

  /** FR-057: the route's refusal; anything but `true` is a refusal. */
  async assertTransition(
    personId: string,
    manifestId: string,
    tx?: RoleGrantClient,
  ): Promise<void> {
    if ((await this.transitionGranted(personId, manifestId, tx)) === true)
      return;
    throw new DomainException(
      ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED,
      'This operation is not granted to the caller.',
    );
  }

  /** The caller themself when they drafted it, else whoever admitted it. */
  private async drafterOf(
    personId: string,
    manifestId: string,
  ): Promise<string | undefined> {
    try {
      const manifest = await this.prisma.release_manifests.findUnique({
        where: { id: manifestId },
        select: { admitted_by: true, manifest_digest: true },
      });
      if (!manifest) return undefined;
      const own = await this.prisma.platform_operator_drafts.findFirst({
        where: {
          kind: 'RELEASE_MANIFEST',
          content_digest: manifest.manifest_digest,
          drafted_by: personId,
        },
        select: { id: true },
      });
      return own ? personId : manifest.admitted_by;
    } catch {
      return undefined;
    }
  }
}
