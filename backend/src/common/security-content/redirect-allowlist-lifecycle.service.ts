import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  PLATFORM_OPERATORS,
  REFUSING_PLATFORM_OPERATORS,
  auditPlatformRecord,
  intentDigest,
  pageByField,
  requirePlatformOperator,
  versionRefusal,
  type PageQuery,
  type PlatformOperatorPort,
} from './governed-record.helper';
import { actOnRedirect, type Acting } from './redirect-allowlist-act.helper';
import {
  endRedirectOrigin,
  type RedirectEndingInput,
} from './redirect-allowlist-ending.helper';
import {
  publishRedirectVersion,
  type RedirectPublicationInput,
} from './redirect-allowlist-publish.helper';
import { PublishedRedirectVersions } from './redirect-allowlist-published.service';
import {
  isWellFormedAllowlistEntry,
  type RedirectSurface,
} from './redirect-allowlist.helper';

const FAMILY = 'platform.redirect_allowlist';

export interface RedirectVersionDraftInput {
  intent_id: string;
  reason: string;
  surface: RedirectSurface;
  origins: string[];
}

/** Exact scheme, host and port only: a pattern, path or prefix is refused. */
function requireExactOrigins(surface: RedirectSurface, origins: string[]) {
  const inexact = origins.filter(
    (origin) =>
      !isWellFormedAllowlistEntry({ surface, origin, pathPrefix: '/' }),
  );
  if (inexact.length > 0) {
    throw versionRefusal('INVALID', 'Every entry must be an exact origin', {
      field: 'origins',
      count: inexact.length,
    });
  }
}

/**
 * Feature 33 FR-032: the lifecycle of the redirect allowlist versions
 * (platform control-plane, no tenant). Only an approved publication adds an
 * origin.
 */
@Injectable()
export class RedirectAllowlistLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(PLATFORM_OPERATORS)
    private readonly operators: PlatformOperatorPort,
  ) {}

  draft(acting: Acting, input: RedirectVersionDraftInput) {
    const { surface } = input;
    const origins = [...new Set(input.origins)].sort();
    const content = { surface, origins, reason: input.reason };
    const digest = intentDigest('redirect-allowlist.draft', {
      actor: acting.personId,
      content,
    });
    return actOnRedirect(this.prisma, this.operators, acting, {
      duty: 'draft',
      digest,
      find: (tx) =>
        tx.redirect_allowlist_version_drafts.findFirst({
          where: { intent_id: input.intent_id },
        }),
      run: async (tx, drafter, refusable) => {
        await refusable(async () => requireExactOrigins(surface, origins));
        const latest =
          await tx.redirect_allowlist_version_publications.findFirst({
            where: { surface },
            orderBy: { version: 'desc' },
          });
        const draft = await tx.redirect_allowlist_version_drafts.create({
          data: {
            ...content,
            base_version: latest?.version ?? 0,
            drafted_by: drafter,
            intent_id: input.intent_id,
            request_digest: digest,
            created_at: new Date(),
          },
        });
        await auditPlatformRecord(
          tx,
          drafter,
          'redirect_allowlist.drafted',
          'RedirectAllowlistVersionDraft',
          draft.id,
        );
        return draft;
      },
    });
  }

  publish(acting: Acting, draftId: string, body: RedirectPublicationInput) {
    return publishRedirectVersion(
      this.prisma,
      this.operators,
      acting,
      draftId,
      body,
    );
  }

  end(acting: Acting, input: RedirectEndingInput) {
    return endRedirectOrigin(this.prisma, this.operators, acting, input);
  }

  async listDrafts(
    personId: string | undefined,
    surface: RedirectSurface,
    query: PageQuery,
  ) {
    await this.requireReader(personId);
    return pageByField(
      query,
      'created_at',
      (id) =>
        this.prisma.redirect_allowlist_version_drafts.findFirst({
          where: { surface, id },
        }),
      (after, orderBy, take) =>
        this.prisma.redirect_allowlist_version_drafts.findMany({
          where: { surface, ...after },
          orderBy,
          take,
        }),
    );
  }

  async listVersions(
    personId: string | undefined,
    surface: RedirectSurface,
    query: PageQuery,
  ) {
    await this.requireReader(personId);
    return pageByField(
      query,
      'version',
      (id) =>
        this.prisma.redirect_allowlist_version_publications.findFirst({
          where: { surface, id },
        }),
      (after, orderBy, take) =>
        this.prisma.redirect_allowlist_version_publications.findMany({
          where: { surface, ...after },
          orderBy,
          take,
        }),
    );
  }

  /** The published origins the reader uses now, or not available. */
  async inForce(personId: string | undefined, surface: RedirectSurface) {
    await this.requireReader(personId);
    const origins = await new PublishedRedirectVersions(
      this.prisma,
    ).originsInForce(surface, new Date());
    return { available: origins !== null, origins };
  }

  private async requireReader(personId: string | undefined): Promise<void> {
    const { operators } = this;
    // A port with its own read question is final: a read records no roster order.
    if (operators.mayRead) {
      if (personId && (await operators.mayRead(FAMILY, personId))) return;
    } else if (personId && (await operators.mayApprove(FAMILY, personId))) {
      return;
    }
    await requirePlatformOperator(
      operators.mayRead ? REFUSING_PLATFORM_OPERATORS : operators,
      'draft',
      FAMILY,
      personId,
    );
  }
}
