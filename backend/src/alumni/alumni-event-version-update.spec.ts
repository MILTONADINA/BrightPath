import {
  CTX,
  EVENT,
  INTENT,
  ORG,
  fakeDeps,
  publishedEvent,
  publishedVersion,
  rejection,
} from './alumni-event-model.spec-fixtures';
import {
  getAlumniEvent,
  listAlumniEvents,
  updateAlumniEvent,
} from './alumni-event-version.helper';

function draft() {
  const deps = fakeDeps();
  deps.db.alumni_events.findFirst.mockResolvedValue(
    publishedEvent({ model_state: 'DRAFT', published_version: null }),
  );
  deps.db.alumni_event_versions.findFirstOrThrow.mockResolvedValue(
    publishedVersion({
      title: 'Old',
      event_type: 'REUNION',
      location_ref_id: null,
      policy_version_id: null,
      fee_obligation_ref: null,
    }),
  );
  deps.db.tenants.findUnique.mockResolvedValue({ timezone: 'Africa/Nairobi' });
  return deps;
}

describe('updateAlumniEvent (append-only versioning, CAS)', () => {
  it('appends version N+1 keeping untouched fields and audits it', async () => {
    const deps = draft();
    const view = await updateAlumniEvent(deps, CTX, EVENT, {
      intent_id: INTENT,
      expected_version: 1,
      title: 'New',
    } as never);
    const created = deps.db.alumni_event_versions.create.mock.calls[0][0].data;
    expect(created).toMatchObject({
      tenant_id: CTX.tenantId,
      organization_id: ORG,
      version: 2,
      title: 'New',
      event_type: 'REUNION',
      state: 'DRAFT',
    });
    expect(
      deps.db.alumni_events.updateMany.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: CTX.tenantId, current_version: 1 });
    expect(view.event_id).toBe(EVENT);
    expect(deps.logAwait).toHaveBeenCalled();
  });

  it('refuses a stale expected_version without writing', async () => {
    const deps = draft();
    const r = await rejection(
      updateAlumniEvent(deps, CTX, EVENT, {
        intent_id: INTENT,
        expected_version: 0,
      } as never),
    );
    expect(r.status).toBe(409);
    expect(deps.db.alumni_event_versions.create).not.toHaveBeenCalled();
  });

  it('refuses when a concurrent writer moved the event first', async () => {
    const deps = draft();
    deps.db.alumni_events.updateMany.mockResolvedValue({ count: 0 });
    const r = await rejection(
      updateAlumniEvent(deps, CTX, EVENT, {
        intent_id: INTENT,
        expected_version: 1,
      } as never),
    );
    expect(r.status).toBe(409);
    expect(deps.db.alumni_event_versions.create).not.toHaveBeenCalled();
  });

  it('refuses an unvalidated location and a virtual session reference', async () => {
    const deps = draft();
    const loc = await rejection(
      updateAlumniEvent(deps, CTX, EVENT, {
        intent_id: INTENT,
        expected_version: 1,
        location_ref_id: 'l',
      } as never),
    );
    expect(loc.status).toBe(422);
    const ses = await rejection(
      updateAlumniEvent(deps, CTX, EVENT, {
        intent_id: INTENT,
        expected_version: 1,
        provider_session_ref: 's',
      } as never),
    );
    expect(ses.status).toBe(422);
    expect(deps.db.alumni_events.updateMany).not.toHaveBeenCalled();
  });

  it('replays the same intent and refuses a reused intent with a different body', async () => {
    const deps = draft();
    await updateAlumniEvent(deps, CTX, EVENT, {
      intent_id: INTENT,
      expected_version: 1,
      title: 'A',
    } as never);
    const digest =
      deps.db.alumni_event_versions.create.mock.calls[0][0].data.request_digest;
    deps.db.alumni_event_versions.findFirst.mockResolvedValue(
      publishedVersion({ request_digest: digest, version: 2 }),
    );
    const replay = await updateAlumniEvent(deps, CTX, EVENT, {
      intent_id: INTENT,
      expected_version: 1,
      title: 'A',
    } as never);
    expect(replay.version).toMatchObject({ version: 2 });
    expect(deps.db.alumni_event_versions.create).toHaveBeenCalledTimes(1);
    const reused = await rejection(
      updateAlumniEvent(deps, CTX, EVENT, {
        intent_id: INTENT,
        expected_version: 1,
        title: 'B',
      } as never),
    );
    expect(reused.status).toBe(409);
  });

  it('answers 404 for an event outside the caller leaf schools', async () => {
    const deps = draft();
    deps.db.alumni_events.findFirst.mockResolvedValue(null);
    expect(
      (
        await rejection(
          updateAlumniEvent(deps, CTX, EVENT, {
            intent_id: INTENT,
            expected_version: 1,
          } as never),
        )
      ).status,
    ).toBe(404);
  });
});

describe('listAlumniEvents / getAlumniEvent', () => {
  it('pages leaf-scoped events with a date window and a next cursor', async () => {
    const deps = fakeDeps();
    deps.db.alumni_events.findMany.mockResolvedValue([
      { id: 'a' },
      { id: 'b' },
      { id: 'c' },
    ]);
    const page = await listAlumniEvents(deps, CTX, {
      limit: 2,
      cursor: 'x',
      from_local_date: '2026-01-01',
      to_local_date: '2026-02-01',
    } as never);
    expect(page).toEqual({
      items: [{ id: 'a' }, { id: 'b' }],
      next_cursor: 'b',
    });
    const where = deps.db.alumni_events.findMany.mock.calls[0][0].where;
    expect(where).toMatchObject({
      tenant_id: CTX.tenantId,
      organization_id: { in: [ORG] },
      id: { gt: 'x' },
    });
    expect(where.event_date.gte.toISOString()).toBe('2026-01-01T00:00:00.000Z');
    expect(deps.db.alumni_events.findMany.mock.calls[0][0].take).toBe(3);
  });

  it('defaults the page size, caps it at 100 and omits absent filters', async () => {
    const deps = fakeDeps();
    deps.db.alumni_events.findMany.mockResolvedValue([{ id: 'a' }]);
    expect(await listAlumniEvents(deps, CTX, {} as never)).toEqual({
      items: [{ id: 'a' }],
      next_cursor: null,
    });
    const arg = deps.db.alumni_events.findMany.mock.calls[0][0];
    expect(arg.take).toBe(26);
    expect(arg.where.event_date).toBeUndefined();
    expect(arg.where.id).toBeUndefined();
    await listAlumniEvents(deps, CTX, { limit: 500 } as never);
    expect(deps.db.alumni_events.findMany.mock.calls[1][0].take).toBe(101);
  });

  it('refuses a tenant-wide or empty scope instead of listing everything', async () => {
    const deps = fakeDeps();
    const r = await rejection(
      listAlumniEvents(
        deps,
        { ...CTX, scope: { tenantWide: true, organizationIds: [] } } as never,
        {} as never,
      ),
    );
    expect(r.status).toBe(404);
    expect(deps.db.alumni_events.findMany).not.toHaveBeenCalled();
  });

  it('reads one event with its current version, and 404s out of scope', async () => {
    const deps = fakeDeps();
    deps.db.alumni_events.findFirst.mockResolvedValue(
      publishedEvent({ current_version: 3 }),
    );
    deps.db.alumni_event_versions.findFirst.mockResolvedValue(
      publishedVersion({ version: 3 }),
    );
    const v = await getAlumniEvent(deps, CTX, EVENT);
    expect(v.version).toMatchObject({ version: 3 });
    expect(
      deps.db.alumni_event_versions.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: CTX.tenantId, version: 3 });
    deps.db.alumni_events.findFirst.mockResolvedValue(
      publishedEvent({ current_version: null }),
    );
    await getAlumniEvent(deps, CTX, EVENT);
    expect(
      deps.db.alumni_event_versions.findFirst.mock.calls[1][0].where.version,
    ).toBe(0);
    deps.db.alumni_events.findFirst.mockResolvedValue(null);
    expect((await rejection(getAlumniEvent(deps, CTX, EVENT))).status).toBe(
      404,
    );
  });
});
