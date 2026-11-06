// PENDING-MIGRATION-COVERAGE: transport_custody_events @ 20261020000100_bpa_transport.sql
import { ConflictException, NotFoundException } from '@nestjs/common';
import { findEventReplay } from './transport-custody-events.helper';
import { findCommittedTrip } from './transport-trip-intent.helper';

const TENANT = 'tenant-1';
const OWN = 'org-own';
const OTHER = 'org-other';
const ID = '33333333-3333-4333-8333-333333333333';

/** Rows keyed like the table, filtered by whatever predicate the query sends. */
function table(rows: Array<Record<string, unknown>>) {
  return {
    findFirst: jest.fn(
      async ({ where }: { where: Record<string, unknown> }) =>
        rows.find((row) =>
          Object.entries(where).every(([key, value]) => row[key] === value),
        ) ?? null,
    ),
    findFirstOrThrow: jest.fn(
      async ({ where }: { where: Record<string, unknown> }) =>
        rows.find((row) =>
          Object.entries(where).every(([key, value]) => row[key] === value),
        ),
    ),
  };
}

describe('findEventReplay school scope [PENDING MIGRATION — NOT DEPLOYED: transport_custody_events]', () => {
  const ctx = { tenantId: TENANT, userId: 'u-1' };
  const access = { organizationId: OWN, trip: { id: 'trip-1' } };
  const replay = (db: object, studentId = 'stu-1') =>
    findEventReplay(db as never, ctx, access as never, ID, studentId, [
      'boarded',
    ]);
  const event = (organization_id: string) => ({
    id: ID,
    tenant_id: TENANT,
    organization_id,
    trip_id: 'trip-1',
    student_id: 'stu-1',
    kind: 'boarded',
    location_present: false,
    stop_label: null,
    captured_at: new Date('2026-10-12T07:00:00Z'),
  });

  it('looks the id up inside the actor school', async () => {
    const events = table([event(OWN)]);
    await expect(
      replay({ transport_custody_events: events }),
    ).resolves.toMatchObject({ id: ID });
    expect(events.findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: TENANT,
      organization_id: OWN,
      id: ID,
    });
  });

  it('answers an id held by another school as 404, not a 409 that confirms it', async () => {
    const events = table([event(OTHER)]);
    const refused = await replay({ transport_custody_events: events }).catch(
      (e: unknown) => e,
    );
    expect(refused).toBeInstanceOf(NotFoundException);
    expect(refused).not.toBeInstanceOf(ConflictException);
  });

  it('is a fresh id when no school holds it, and a conflict when the school reuses it', async () => {
    await expect(
      replay({ transport_custody_events: table([]) }),
    ).resolves.toBeNull();
    await expect(
      replay({ transport_custody_events: table([event(OWN)]) }, 'stu-2'),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('findCommittedTrip school scope', () => {
  const trip = (organization_id: string | null) => ({
    id: 'trip-1',
    tenant_id: TENANT,
    organization_id,
    intent_id: ID,
    intent_digest: 'digest-1',
  });
  const find = (rows: Array<Record<string, unknown>>, org: string | null) =>
    findCommittedTrip(
      { transport_trips: table(rows) } as never,
      TENANT,
      org,
      ID,
      'digest-1',
    );

  it('replays the committed trip of the same school', async () => {
    await expect(find([trip(OWN)], OWN)).resolves.toMatchObject({
      id: 'trip-1',
    });
  });

  it('answers an intent held by another school as 404, not a 409', async () => {
    const refused = await find([trip(OTHER)], OWN).catch((e: unknown) => e);
    expect(refused).toBeInstanceOf(NotFoundException);
  });

  it('is null for a fresh intent and a conflict for a changed payload', async () => {
    await expect(find([], OWN)).resolves.toBeNull();
    await expect(
      findCommittedTrip(
        { transport_trips: table([trip(OWN)]) } as never,
        TENANT,
        OWN,
        ID,
        'other-digest',
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
