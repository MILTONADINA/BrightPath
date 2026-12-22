/**
 * Feature 30 FR-051: the check the manifest transition route calls with its
 * target. The drafter is whoever admitted the manifest, read from the stored
 * control-plane record; an unknown or unreadable one refuses. Its own class,
 * so only a caller of this check reaches the manifest table.
 */
import { Injectable } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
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
  ): Promise<boolean> {
    let drafterId: string | undefined;
    try {
      const manifest = await this.prisma.release_manifests.findUnique({
        where: { id: manifestId },
        select: { admitted_by: true },
      });
      drafterId = manifest?.admitted_by;
    } catch {
      drafterId = undefined;
    }
    const capability = 'release.manifest.transition';
    const question = { capability, personId, drafterId };
    return (await this.sources.decide(question)).granted;
  }

  /** FR-057: the route's refusal; anything but `true` is a refusal. */
  async assertTransition(personId: string, manifestId: string): Promise<void> {
    if ((await this.transitionGranted(personId, manifestId)) === true) return;
    throw new DomainException(
      ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED,
      'This operation is not granted to the caller.',
    );
  }
}
