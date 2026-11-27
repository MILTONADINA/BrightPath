import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import type { AlumniOecCapability } from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import {
  UNCONFIGURED_EVENT_OPS_PORTS,
  type AlumniEventOpsPorts,
} from './alumni-event-ops.ports';
import {
  draftEventMedia,
  publishEventMedia,
} from './alumni-event-media.helper';

/**
 * FR-012 / US-48.7 behaviour: media publishes only with publisher authority
 * and current subject consent; withdrawn consent or a substituted actor or
 * audience denies with `event_media_denied`; a retry keeps one version.
 */
const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const EVENT = '33333333-3333-4333-8333-333333333333';
const P1 = '55555555-5555-4555-8555-555555555551';
const P2 = '55555555-5555-4555-8555-555555555552';
const NOW = new Date('2026-11-12T10:00:00Z');

const actor = (userId: string, ...caps: AlumniOecCapability[]) => ({
  tenantId: T,
  organizationId: ORG,
  userId,
  capabilities: new Set(caps),
});
const publisher = actor('publisher-1', 'alumni.event.media.publish');

const codeOf = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return (error as { getResponse(): { code: string } }).getResponse().code;
  }
  throw new Error('expected a refusal');
};

type Row = Record<string, unknown> & { id: string };

function makeDeps(
  opts: { eventInLeaf?: boolean; registrations?: number } = {},
) {
  const rows: Row[] = [];
  const matches = (row: Row, where: Record<string, unknown>) =>
    Object.entries(where).every(([k, v]) => row[k] === v);
  const media = {
    findFirst: jest.fn(
      async ({ where }: { where: Record<string, unknown> }) => {
        const hits = rows.filter((r) => matches(r, where));
        return (
          hits.sort(
            (a, b) => (b.version as number) - (a.version as number),
          )[0] ?? null
        );
      },
    ),
    create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
      const row = {
        id: `media-${rows.length + 1}`,
        publish_intent_id: null,
        published_at: null,
        ...data,
      } as Row;
      rows.push(row);
      return row;
    }),
    updateMany: jest.fn(
      async ({
        where,
        data,
      }: {
        where: Record<string, unknown>;
        data: Record<string, unknown>;
      }) => {
        const hit = rows.find((r) => matches(r, where));
        if (!hit) return { count: 0 };
        Object.assign(hit, data);
        return { count: 1 };
      },
    ),
  };
  const prisma = {
    alumni_event_media_versions: media,
    alumni_events: {
      findFirst: jest.fn(async () =>
        opts.eventInLeaf === false ? null : { id: EVENT },
      ),
    },
    alumni_event_registrations: {
      count: jest.fn(
        async ({ where }: { where: { id: { in: string[] } } }) =>
          opts.registrations ?? where.id.in.length,
      ),
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  const audit = { logAwait: jest.fn(async () => undefined) };
  return {
    deps: { prisma: prisma as never, audit: audit as never },
    prisma,
    audit,
    rows,
  };
}

const ports = (consent: Record<string, boolean>): AlumniEventOpsPorts => ({
  ...UNCONFIGURED_EVENT_OPS_PORTS,
  mediaConsentCurrent: jest.fn(
    async (_t: string, _o: string, _e: string, participantId: string) =>
      consent[participantId] === true,
  ),
});

const draftBody = {
  intent_id: 'media-draft-0001',
  object_ref: 'media://event/photo-1',
  fields: ['image', 'caption'],
  audience: 'ALUMNI_MEMBERS',
  subject_participant_ids: [P1, P2],
};

async function drafted(h: ReturnType<typeof makeDeps>) {
  return draftEventMedia(h.deps, publisher, EVENT, draftBody);
}

const refusalSignals = (audit: { logAwait: jest.Mock }) =>
  audit.logAwait.mock.calls
    .map(
      ([entry]) =>
        entry as { resourceType: string; changes?: { signal?: string } },
    )
    .filter((e) => e.resourceType.startsWith('alumni_oec_refusal:'))
    .map((e) => e.changes?.signal);

describe('FR-012 US-48.7 event media publication', () => {
  it('US-48.7 publishes only the approved fields, version and audience when every subject consent is current', async () => {
    const h = makeDeps();
    const draft = await drafted(h);
    const result = await publishEventMedia(
      h.deps,
      ports({ [P1]: true, [P2]: true }),
      publisher,
      EVENT,
      draft.id,
      {
        intent_id: 'media-publish-0001',
        version: draft.version,
        audience: 'ALUMNI_MEMBERS',
      },
      NOW,
    );
    expect(result).toEqual({
      id: draft.id,
      event_id: EVENT,
      version: 1,
      fields: ['image', 'caption'],
      audience: 'ALUMNI_MEMBERS',
      state: 'PUBLISHED',
      subject_count: 2,
      published_at: NOW.toISOString(),
    });
    expect(result).not.toHaveProperty('subject_participant_ids');
    const where =
      h.prisma.alumni_event_media_versions.updateMany.mock.calls[0][0].where;
    expect(where).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      state: 'DRAFT',
      publisher_id: 'publisher-1',
    });
  });

  it('FR-012 re-reads consent at publish and denies the disclosure when one subject withdrew (event_media_denied)', async () => {
    const h = makeDeps();
    const draft = await drafted(h);
    const p = ports({ [P1]: true, [P2]: false });
    const code = await codeOf(
      publishEventMedia(
        h.deps,
        p,
        publisher,
        EVENT,
        draft.id,
        {
          intent_id: 'media-publish-0002',
          version: 1,
          audience: 'ALUMNI_MEMBERS',
        },
        NOW,
      ),
    );
    expect(code).toBe(ErrorCode.ALUMNI_CONSENT_MISSING);
    expect(p.mediaConsentCurrent).toHaveBeenCalledWith(T, ORG, EVENT, P2);
    expect(
      h.prisma.alumni_event_media_versions.updateMany,
    ).not.toHaveBeenCalled();
    expect(refusalSignals(h.audit)).toEqual(['event_media_denied']);
  });

  it('FR-012 a substituted actor before publication is denied (event_media_denied)', async () => {
    const h = makeDeps();
    const draft = await drafted(h);
    const other = actor('publisher-2', 'alumni.event.media.publish');
    const code = await codeOf(
      publishEventMedia(
        h.deps,
        ports({ [P1]: true, [P2]: true }),
        other,
        EVENT,
        draft.id,
        {
          intent_id: 'media-publish-0003',
          version: 1,
          audience: 'ALUMNI_MEMBERS',
        },
        NOW,
      ),
    );
    expect(code).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    expect(refusalSignals(h.audit)).toEqual(['event_media_denied']);
    expect(
      h.prisma.alumni_event_media_versions.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('FR-012 a substituted audience or version before publication is denied', async () => {
    const h = makeDeps();
    const draft = await drafted(h);
    const p = ports({ [P1]: true, [P2]: true });
    expect(
      await codeOf(
        publishEventMedia(
          h.deps,
          p,
          publisher,
          EVENT,
          draft.id,
          {
            intent_id: 'media-publish-0004',
            version: 1,
            audience: 'PUBLIC_WEB',
          },
          NOW,
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    expect(
      await codeOf(
        publishEventMedia(
          h.deps,
          p,
          publisher,
          EVENT,
          draft.id,
          {
            intent_id: 'media-publish-0005',
            version: 2,
            audience: 'ALUMNI_MEMBERS',
          },
          NOW,
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    expect(refusalSignals(h.audit)).toEqual([
      'event_media_denied',
      'event_media_denied',
    ]);
  });

  it('US-48.7 participant consent never grants publisher capability and attendance grants nothing', async () => {
    const h = makeDeps();
    const draft = await drafted(h);
    const participantActor = actor('participant-1'); // consenting, attended, no capability
    const code = await codeOf(
      publishEventMedia(
        h.deps,
        ports({ [P1]: true, [P2]: true }),
        participantActor,
        EVENT,
        draft.id,
        {
          intent_id: 'media-publish-0006',
          version: 1,
          audience: 'ALUMNI_MEMBERS',
        },
        NOW,
      ),
    );
    expect(code).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(
      await codeOf(
        draftEventMedia(h.deps, participantActor, EVENT, {
          ...draftBody,
          intent_id: 'media-draft-0099',
        }),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
  });

  it('US-48.7 a retry of the publish intent preserves one attributable version', async () => {
    const h = makeDeps();
    const draft = await drafted(h);
    const p = ports({ [P1]: true, [P2]: true });
    const body = {
      intent_id: 'media-publish-0007',
      version: 1,
      audience: 'ALUMNI_MEMBERS',
    };
    const first = await publishEventMedia(
      h.deps,
      p,
      publisher,
      EVENT,
      draft.id,
      body,
      NOW,
    );
    const retry = await publishEventMedia(
      h.deps,
      p,
      publisher,
      EVENT,
      draft.id,
      body,
      new Date('2026-11-12T11:00:00Z'),
    );
    expect(retry).toEqual(first);
    expect(
      h.prisma.alumni_event_media_versions.updateMany,
    ).toHaveBeenCalledTimes(1);
    const published = h.audit.logAwait.mock.calls.filter(
      ([e]) =>
        (e as { resourceType: string }).resourceType ===
        'alumni.event.media.published',
    );
    expect(published).toHaveLength(1);
    // Another intent cannot re-attribute the published version.
    expect(
      await codeOf(
        publishEventMedia(
          h.deps,
          p,
          publisher,
          EVENT,
          draft.id,
          { ...body, intent_id: 'media-publish-0008' },
          NOW,
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    // The same intent with a different request is refused.
    expect(
      await codeOf(
        publishEventMedia(
          h.deps,
          p,
          publisher,
          EVENT,
          draft.id,
          { ...body, audience: 'PUBLIC_WEB' },
          NOW,
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_INTENT_REUSED);
  });

  it('FR-012 unconfigured consent ports deny every publication (deny by default)', async () => {
    const h = makeDeps();
    const draft = await drafted(h);
    const code = await codeOf(
      publishEventMedia(
        h.deps,
        UNCONFIGURED_EVENT_OPS_PORTS,
        publisher,
        EVENT,
        draft.id,
        {
          intent_id: 'media-publish-0009',
          version: 1,
          audience: 'ALUMNI_MEMBERS',
        },
        NOW,
      ),
    );
    expect(code).toBe(ErrorCode.ALUMNI_CONSENT_MISSING);
  });

  it('FR-012 a draft replay returns the committed draft and a new draft of the same object gets the next version', async () => {
    const h = makeDeps();
    const first = await drafted(h);
    const replay = await drafted(h);
    expect(replay).toEqual(first);
    expect(h.prisma.alumni_event_media_versions.create).toHaveBeenCalledTimes(
      1,
    );
    const second = await draftEventMedia(h.deps, publisher, EVENT, {
      ...draftBody,
      intent_id: 'media-draft-0002',
    });
    expect(second.version).toBe(2);
    expect(
      await codeOf(
        draftEventMedia(h.deps, publisher, EVENT, {
          ...draftBody,
          audience: 'PUBLIC_WEB',
        }),
      ),
    ).toBe(ErrorCode.ALUMNI_INTENT_REUSED);
  });

  it('FR-012 an event outside the leaf school or a subject who is not a registration answers 404', async () => {
    expect(
      await codeOf(
        draftEventMedia(
          makeDeps({ eventInLeaf: false }).deps,
          publisher,
          EVENT,
          draftBody,
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(
      await codeOf(
        draftEventMedia(
          makeDeps({ registrations: 1 }).deps,
          publisher,
          EVENT,
          draftBody,
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
  });

  it('FR-012 an unknown or cross-scope media version answers 404', async () => {
    const h = makeDeps();
    const code = await codeOf(
      publishEventMedia(
        h.deps,
        ports({}),
        publisher,
        EVENT,
        'missing-media',
        {
          intent_id: 'media-publish-0010',
          version: 1,
          audience: 'ALUMNI_MEMBERS',
        },
        NOW,
      ),
    );
    expect(code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
  });
});

describe('event media drafting and publication edge paths', () => {
  const p2002 = () =>
    new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'test',
    });

  it('drafts media with no identifiable subjects without a registration lookup', async () => {
    const h = makeDeps();
    const draft = await draftEventMedia(h.deps, publisher, EVENT, {
      ...draftBody,
      subject_participant_ids: [],
    });
    expect(draft.subject_count).toBe(0);
    expect(h.prisma.alumni_event_registrations.count).not.toHaveBeenCalled();
  });

  it('answers the committed draft when a concurrent same-intent request wins the unique race', async () => {
    const h = makeDeps();
    const committed = {
      id: 'media-9',
      event_id: EVENT,
      version: 1,
      fields: ['image'],
      audience: 'ALUMNI_MEMBERS',
      state: 'DRAFT',
      subject_participant_ids: [],
      publisher_id: 'publisher-1',
      published_at: null,
    };
    h.prisma.alumni_event_media_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(committed as never);
    h.prisma.$transaction.mockRejectedValueOnce(p2002());
    const out = await draftEventMedia(h.deps, publisher, EVENT, {
      ...draftBody,
      subject_participant_ids: [],
    });
    expect(out).toMatchObject({ id: 'media-9', state: 'DRAFT' });
  });

  it('refuses reuse of the intent when the raced winner belongs to another publisher', async () => {
    const h = makeDeps();
    h.prisma.alumni_event_media_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: 'media-9',
        event_id: EVENT,
        publisher_id: 'someone-else',
      } as never);
    h.prisma.$transaction.mockRejectedValueOnce(p2002());
    expect(
      await codeOf(
        draftEventMedia(h.deps, publisher, EVENT, {
          ...draftBody,
          subject_participant_ids: [],
        }),
      ),
    ).toBe(ErrorCode.ALUMNI_INTENT_REUSED);
  });

  it('rethrows an unexpected transaction failure unchanged', async () => {
    const h = makeDeps();
    h.prisma.$transaction.mockRejectedValueOnce(new Error('db down'));
    await expect(
      draftEventMedia(h.deps, publisher, EVENT, {
        ...draftBody,
        subject_participant_ids: [],
      }),
    ).rejects.toThrow('db down');
  });

  it('refuses a publish whose guarded update moves no row (stale)', async () => {
    const h = makeDeps();
    const draft = await drafted(h);
    h.prisma.alumni_event_media_versions.updateMany.mockResolvedValueOnce({
      count: 0,
    });
    const code = await codeOf(
      publishEventMedia(
        h.deps,
        ports({ [P1]: true, [P2]: true }),
        publisher,
        EVENT,
        draft.id,
        {
          intent_id: 'media-publish-0020',
          version: 1,
          audience: 'ALUMNI_MEMBERS',
        },
        NOW,
      ),
    );
    expect(code).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    expect(h.audit.logAwait).not.toHaveBeenCalledWith(
      expect.objectContaining({ resourceType: 'alumni.event.media.published' }),
      expect.anything(),
    );
  });
});
