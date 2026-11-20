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
 * Feature 48 proof: BP-BLUEPRINT-0713-MEDIA-001 FR-012 through the real media
 * draft and publish helpers. Only Prisma, audit and the consent port are doubled.
 */
const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const EVENT = '33333333-3333-4333-8333-333333333333';
const S1 = 'subject-1';
const S2 = 'subject-2';
const NOW = new Date('2026-11-12T09:00:00Z');
const actor = (userId: string, ...caps: AlumniOecCapability[]) => ({
  tenantId: T,
  organizationId: ORG,
  userId,
  capabilities: new Set(caps),
});
const PUBLISHER = actor('publisher-1', 'alumni.event.media.publish');
const codeOf = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return (error as { getResponse(): { code: string } }).getResponse().code;
  }
  throw new Error('expected a refusal');
};

type Row = Record<string, unknown>;
function world() {
  const versions: Row[] = [];
  const audits: Row[] = [];
  const equal = (row: Row, where: Row) =>
    Object.entries(where).every(([k, v]) => (row[k] ?? null) === v);
  const prisma = {
    alumni_events: {
      findFirst: jest.fn(async ({ where }: { where: Row }) =>
        where.id === EVENT ? { id: EVENT } : null,
      ),
    },
    alumni_event_registrations: {
      count: jest.fn(
        async ({ where }: { where: { id: { in: string[] } } }) =>
          where.id.in.filter((id) => [S1, S2].includes(id)).length,
      ),
    },
    alumni_event_media_versions: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          versions.find((r) => equal(r, where)) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: Row }) => {
        const row = {
          id: `m-${versions.length + 1}`,
          publish_intent_id: null,
          published_at: null,
          ...data,
        };
        versions.push(row);
        return row;
      }),
      updateMany: jest.fn(
        async ({ where, data }: { where: Row; data: Row }) => {
          const hit = versions.filter((r) => equal(r, where));
          hit.forEach((r) => Object.assign(r, data));
          return { count: hit.length };
        },
      ),
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  const audit = { logAwait: jest.fn(async (e: Row) => void audits.push(e)) };
  return { prisma, audit, versions, audits, deps: { prisma, audit } as never };
}
const consent = (current: string[]) =>
  ({
    ...UNCONFIGURED_EVENT_OPS_PORTS,
    mediaConsentCurrent: jest.fn(
      async (_t: string, _o: string, _e: string, id: string) =>
        current.includes(id),
    ),
  }) as AlumniEventOpsPorts & { mediaConsentCurrent: jest.Mock };
const draftBody = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: 'intent-m-1',
    object_ref: 'obj-1',
    fields: ['photo', 'caption'],
    audience: 'ALUMNI',
    subject_participant_ids: [S1, S2],
    ...over,
  }) as never;
const publishBody = (over: Record<string, unknown> = {}) => ({
  intent_id: 'intent-p-1',
  version: 1,
  audience: 'ALUMNI',
  ...over,
});

describe('BP-BLUEPRINT-0713-MEDIA-001 FR-012 event media publication', () => {
  it('BP-BLUEPRINT-0713-MEDIA-001 FR-012: drafting needs the publisher capability, which participation and attendance never grant, and subjects must be registrations of this event', async () => {
    const w = world();
    expect(
      await codeOf(
        draftEventMedia(
          w.deps,
          actor(
            'participant-1',
            'alumni.event.attendance',
            'alumni.event.operate',
          ),
          EVENT,
          draftBody(),
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(w.versions).toHaveLength(0);
    expect(JSON.stringify(w.audits)).toContain('event_media_denied');
    expect(
      await codeOf(
        draftEventMedia(
          w.deps,
          PUBLISHER,
          EVENT,
          draftBody({ subject_participant_ids: [S1, 'stranger'] }),
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(
      await codeOf(
        draftEventMedia(
          w.deps,
          PUBLISHER,
          'other-event',
          draftBody({ intent_id: 'intent-m-2' }),
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(w.versions).toHaveLength(0);
    const ok = await draftEventMedia(w.deps, PUBLISHER, EVENT, draftBody());
    expect(ok).toMatchObject({
      version: 1,
      state: 'DRAFT',
      audience: 'ALUMNI',
      fields: ['photo', 'caption'],
      subject_count: 2,
      published_at: null,
    });
    expect(w.versions[0]).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      publisher_id: 'publisher-1',
    });
    expect(
      w.prisma.alumni_events.findFirst.mock.calls[0][0].where.users.is.staff.is,
    ).toEqual({ organization_id: ORG, deleted_at: null });
  });

  it('BP-BLUEPRINT-0713-MEDIA-001 FR-012: publication re-reads each subject consent now and one withdrawn grant denies the whole disclosure', async () => {
    const w = world();
    await draftEventMedia(w.deps, PUBLISHER, EVENT, draftBody());
    const withdrawn = consent([S1]);
    expect(
      await codeOf(
        publishEventMedia(
          w.deps,
          withdrawn,
          PUBLISHER,
          EVENT,
          'm-1',
          publishBody(),
          NOW,
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_CONSENT_MISSING);
    expect(withdrawn.mediaConsentCurrent).toHaveBeenCalledWith(
      T,
      ORG,
      EVENT,
      S2,
    );
    expect(w.versions[0]).toMatchObject({ state: 'DRAFT', published_at: null });
    expect(JSON.stringify(w.audits)).toContain('event_media_denied');

    const current = consent([S1, S2]);
    const done = await publishEventMedia(
      w.deps,
      current,
      PUBLISHER,
      EVENT,
      'm-1',
      publishBody(),
      NOW,
    );
    expect(done).toMatchObject({
      state: 'PUBLISHED',
      version: 1,
      audience: 'ALUMNI',
      published_at: NOW.toISOString(),
    });
    expect(current.mediaConsentCurrent).toHaveBeenCalledTimes(2);
    expect(w.versions[0]).toMatchObject({
      state: 'PUBLISHED',
      publish_intent_id: 'intent-p-1',
      publisher_id: 'publisher-1',
    });
  });

  it('BP-BLUEPRINT-0713-MEDIA-001 FR-012: a substituted actor, audience or version denies, a publisher without the capability denies and nothing is published', async () => {
    const w = world();
    await draftEventMedia(w.deps, PUBLISHER, EVENT, draftBody());
    const all = consent([S1, S2]);
    expect(
      await codeOf(
        publishEventMedia(
          w.deps,
          all,
          actor('publisher-2', 'alumni.event.media.publish'),
          EVENT,
          'm-1',
          publishBody(),
          NOW,
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    expect(
      await codeOf(
        publishEventMedia(
          w.deps,
          all,
          PUBLISHER,
          EVENT,
          'm-1',
          publishBody({ intent_id: 'intent-p-2', audience: 'PUBLIC' }),
          NOW,
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    expect(
      await codeOf(
        publishEventMedia(
          w.deps,
          all,
          PUBLISHER,
          EVENT,
          'm-1',
          publishBody({ intent_id: 'intent-p-3', version: 2 }),
          NOW,
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    expect(
      await codeOf(
        publishEventMedia(
          w.deps,
          all,
          actor('publisher-1', 'alumni.event.attendance'),
          EVENT,
          'm-1',
          publishBody({ intent_id: 'intent-p-4' }),
          NOW,
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(
      await codeOf(
        publishEventMedia(
          w.deps,
          all,
          PUBLISHER,
          'other-event',
          'm-1',
          publishBody({ intent_id: 'intent-p-5' }),
          NOW,
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(w.versions[0]).toMatchObject({
      state: 'DRAFT',
      published_at: null,
      publish_intent_id: null,
    });
  });

  it('BP-BLUEPRINT-0713-MEDIA-001 FR-012: a retry preserves one attributable version and a second intent cannot re-publish or re-attribute it', async () => {
    const w = world();
    await draftEventMedia(w.deps, PUBLISHER, EVENT, draftBody());
    const all = consent([S1, S2]);
    const first = await publishEventMedia(
      w.deps,
      all,
      PUBLISHER,
      EVENT,
      'm-1',
      publishBody(),
      NOW,
    );
    const retry = await publishEventMedia(
      w.deps,
      all,
      PUBLISHER,
      EVENT,
      'm-1',
      publishBody(),
      new Date(NOW.getTime() + 60_000),
    );
    expect(retry).toEqual(first);
    expect(
      w.prisma.alumni_event_media_versions.updateMany,
    ).toHaveBeenCalledTimes(1);
    expect(
      await codeOf(
        publishEventMedia(
          w.deps,
          all,
          PUBLISHER,
          EVENT,
          'm-1',
          publishBody({ intent_id: 'intent-p-9' }),
          NOW,
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    expect(
      await codeOf(
        publishEventMedia(
          w.deps,
          all,
          PUBLISHER,
          EVENT,
          'm-1',
          publishBody({ version: 3 }),
          NOW,
        ),
      ),
    ).toBe(ErrorCode.ALUMNI_INTENT_REUSED);
    // a re-draft of the same object under a new intent is version 2, never an overwrite
    const redraft = await draftEventMedia(
      w.deps,
      PUBLISHER,
      EVENT,
      draftBody({ intent_id: 'intent-m-9' }),
    );
    expect(redraft.version).toBe(2);
    expect(w.versions.map((v) => [v.version, v.state])).toEqual([
      [1, 'PUBLISHED'],
      [2, 'DRAFT'],
    ]);
  });
});
