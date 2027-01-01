import type { PrismaService } from '../../prisma/prisma.service';
import { actOnRedirect, type Acting } from './redirect-allowlist-act.helper';
import {
  auditPlatformRecord,
  intentDigest,
  versionRefusal,
  type PlatformOperatorPort,
} from './governed-record.helper';
import type { RedirectSurface } from './redirect-allowlist.helper';
import {
  admittedOrigins,
  ownOrigin,
} from './redirect-allowlist-published.service';

export interface RedirectEndingInput {
  intent_id: string;
  reason: string;
  surface: RedirectSurface;
  origin: string;
}

/**
 * Feature 33 FR-032: end one origin of a surface. It only narrows, so one
 * operator holding either duty may do it; it is admitted no more from the next
 * read on. The product's own origin cannot be ended.
 */
export function endRedirectOrigin(
  prisma: PrismaService,
  operators: PlatformOperatorPort,
  acting: Acting,
  input: RedirectEndingInput,
) {
  const { intent_id, reason, surface, origin } = input;
  const digest = intentDigest('redirect-allowlist.end', {
    actor: acting.personId,
    surface,
    origin,
    reason,
  });
  return actOnRedirect(prisma, operators, acting, {
    duty: 'either',
    digest,
    find: (tx) =>
      tx.redirect_allowlist_origin_endings.findFirst({ where: { intent_id } }),
    run: async (tx, person, refusable) => {
      await refusable(async () => {
        const admitted = await admittedOrigins(tx, surface, new Date());
        if (origin === ownOrigin(surface) || !admitted.includes(origin)) {
          throw versionRefusal(
            'INVALID',
            'Only an admitted origin other than the product own origin can be ended',
            { field: 'origin' },
          );
        }
      });
      const ending = await tx.redirect_allowlist_origin_endings.create({
        data: {
          surface,
          origin,
          reason,
          ended_by: person,
          intent_id,
          request_digest: digest,
          ended_at: new Date(),
        },
      });
      await auditPlatformRecord(
        tx,
        person,
        'redirect_allowlist.origin_ended',
        'RedirectAllowlistOriginEnding',
        ending.id,
      );
      return ending;
    },
  });
}
