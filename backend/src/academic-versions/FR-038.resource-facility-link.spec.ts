import { ValidationPipe, type Type } from '@nestjs/common';
import { existsSync, readFileSync } from 'fs';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { AcademicResourceVersionController } from './academic-resource-version.controller';
import { AcademicResourceVersionService } from './academic-resource-version.service';
import {
  Answer,
  CHANGE,
  FOREIGN_ROOM,
  KEY,
  LINK_MIGRATION,
  MISMATCH_ROOM,
  NEW_ROOM,
  ROOM,
  Row,
  SIBLING_ROOM,
  UNOWNED_ROOM,
  booking,
  databaseSteps,
  runSql,
  storedVersion,
  world,
} from './academic-resource-version-bookings.spec-helper';
import {
  ACTOR,
  SCHOOL,
  SCHOOL_SCOPE,
  TENANT,
} from './academic-versions-fixture.spec-helper';

jest.mock('../common/tenant-timezone.util', () => ({
  resolveTenantLocalDate: jest.fn().mockResolvedValue('2027-02-01'),
}));
jest.setTimeout(120_000);

/**
 * BP-ACADEMIC-RESOURCE-VERSION-001 FR-038: the resource version links the
 * facility that timetables book, within one tenant and school.
 */
const service = (w: ReturnType<typeof world>) =>
  new AcademicResourceVersionService(w.db);
const supersede = async (
  w: ReturnType<typeof world>,
  over: Row = {},
): Promise<Answer> => {
  const dto = { ...CHANGE, ...over };
  return service(w).supersede(ACTOR, TENANT, SCHOOL_SCOPE, KEY, dto);
};
const publish = async (
  w: ReturnType<typeof world>,
  over: Row = {},
): Promise<Answer> => {
  const { base_version_no: _unused, ...body } = CHANGE;
  const dto = { ...body, ...over };
  return service(w).publish(ACTOR, TENANT, SCHOOL_SCOPE, dto);
};
const refused = {
  response: expect.objectContaining({
    code: 'ACADEMIC_RESOURCE_VALUE_INVALID',
  }),
};

describe('BP-ACADEMIC-RESOURCE-VERSION-001 FR-038: facility link of a resource version', () => {
  it('a new resource stores the facility it names and answers it', async () => {
    const w = world({ versions: [] });
    const answer = await publish(w, { facility_id: ROOM });
    expect(w.create.mock.calls[0]?.[0].data).toMatchObject({
      facility_id: ROOM,
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    expect(answer.facility_id).toBe(ROOM);
  });

  it('a resource without a facility stores none and answers none', async () => {
    const w = world({ versions: [] });
    const answer = await publish(w);
    expect(answer.facility_id).toBeNull();
    expect(w.facilities.findFirst).not.toHaveBeenCalled();
  });

  it.each([
    ['of another tenant', FOREIGN_ROOM],
    ['of another tenant carrying this school id', MISMATCH_ROOM],
    ['of another school', SIBLING_ROOM],
    ['with no school', UNOWNED_ROOM],
    ['that does not exist', KEY],
  ])('refuses a facility %s and writes nothing', async (_label, facility) => {
    const created = world({ versions: [] });
    await expect(
      publish(created, { facility_id: facility }),
    ).rejects.toMatchObject(refused);
    const changed = world();
    await expect(
      supersede(changed, { facility_id: facility }),
    ).rejects.toMatchObject(refused);
    expect(created.create).not.toHaveBeenCalled();
    expect(changed.create).not.toHaveBeenCalled();
    expect(changed.updateMany).not.toHaveBeenCalled();
  });

  it('a superseding edit that omits the facility keeps the current link', async () => {
    const w = world();
    const answer = await supersede(w, { capacity: 20 });
    expect(w.create.mock.calls[0]?.[0].data).toMatchObject({
      facility_id: ROOM,
      version_no: 2,
    });
    expect(answer.facility_id).toBe(ROOM);
  });

  it('a kept link that now belongs to another school refuses the edit', async () => {
    const w = world({
      versions: [storedVersion({ facility_id: SIBLING_ROOM })],
    });
    await expect(supersede(w)).rejects.toMatchObject(refused);
    expect(w.create).not.toHaveBeenCalled();
  });

  it('the supersede route accepts a facility uuid and refuses anything else, null included', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const types = Reflect.getMetadata(
      'design:paramtypes',
      AcademicResourceVersionController.prototype,
      'supersede',
    ) as Type<unknown>[];
    const body = (value: unknown) =>
      pipe.transform(value, { type: 'body', metatype: types[2] });
    await expect(body({ ...CHANGE, facility_id: ROOM })).resolves.toMatchObject(
      { facility_id: ROOM, capacity: 30 },
    );
    await expect(body(CHANGE)).resolves.toMatchObject({ capacity: 30 });
    for (const bad of [null, '', 'room-1']) {
      await expect(body({ ...CHANGE, facility_id: bad })).rejects.toBeDefined();
    }
  });

  it('the write responses match their published DTOs', async () => {
    const determined = await supersede(world({ bookings: [booking(1)] }), {
      capacity: 20,
      facility_id: NEW_ROOM,
    });
    const unlinked = await supersede(
      world({ versions: [storedVersion({ facility_id: null })] }),
    );
    const created = await publish(world({ versions: [] }), {
      facility_id: ROOM,
    });
    expect(determined.revalidation?.bookings).toHaveLength(1);
    expect(unlinked.revalidation?.state).toBe('NOT_DETERMINABLE');
    for (const [handler, answer] of [
      ['supersede', determined],
      ['supersede', unlinked],
      ['publish', created],
    ] as const) {
      expect(
        routeResponseMismatches(
          AcademicResourceVersionController,
          handler,
          answer,
        ),
      ).toEqual([]);
    }
  });
});

describe('BP-ACADEMIC-RESOURCE-VERSION-001 FR-038: facility link migration', () => {
  const version = (n: number, facility?: string) => `
    INSERT INTO public.academic_resource_versions (id, tenant_id, organization_id,
      resource_key, version_no, name, resource_kind, capacity, effective_from,
      availability, safety_assertions, evidence_provenance, status, published_by,
      intent_id, intent_digest ${facility ? ', facility_id' : ''})
    VALUES ('00000000-0000-4000-8000-00000000000${n}', '${TENANT}', '${SCHOOL}',
      '00000000-0000-4000-8000-00000000010${n}', 1, 'Lab', 'laboratory', 30,
      '2027-01-01', '[]', '[]', 'Survey', 'published', '${ACTOR}',
      '00000000-0000-4000-8000-00000000020${n}', '${'a'.repeat(64)}'
      ${facility ? `, '${facility}'` : ''});`;

  it('adds a nullable, indexed, tenant-scoped link and changes no existing row', () => {
    const before = `SELECT to_jsonb(v) - 'facility_id' AS row, xmin::text AS tx
      FROM public.academic_resource_versions v ORDER BY id`;
    const steps = [
      ...databaseSteps(false),
      { sql: version(1) },
      { sql: before },
      ...(existsSync(LINK_MIGRATION)
        ? [{ sql: readFileSync(LINK_MIGRATION, 'utf8') }]
        : []),
      { sql: before },
      {
        sql: `SELECT data_type, is_nullable FROM information_schema.columns
          WHERE table_name = 'academic_resource_versions' AND column_name = 'facility_id'`,
      },
      {
        sql: `SELECT indexdef FROM pg_indexes
          WHERE tablename = 'academic_resource_versions' AND indexdef LIKE '%facility_id%'`,
      },
      {
        sql: `SELECT relrowsecurity, (SELECT count(*)::int FROM pg_policies
            WHERE tablename = 'academic_resource_versions') AS policies
          FROM pg_class WHERE relname = 'academic_resource_versions'`,
      },
      { sql: version(2, FOREIGN_ROOM) },
      { sql: version(3, ROOM) },
      {
        sql: `UPDATE public.academic_resource_versions SET facility_id = '${NEW_ROOM}'
          WHERE id = '00000000-0000-4000-8000-000000000003'`,
      },
      {
        sql: `UPDATE public.academic_resource_versions SET status = 'superseded'
          WHERE id = '00000000-0000-4000-8000-000000000003'`,
      },
      { sql: `DELETE FROM public.facilities WHERE id = '${ROOM}'` },
    ];
    const out = runSql(steps);
    const [
      old,
      unchanged,
      column,
      index,
      rls,
      foreign,
      own,
      moved,
      retired,
      deleted,
    ] = [-11, -9, -8, -7, -6, -5, -4, -3, -2, -1].map(
      (i) => out[out.length + i],
    );
    expect(column.rows).toEqual([{ data_type: 'uuid', is_nullable: 'YES' }]);
    expect(unchanged.rows).toEqual(old.rows);
    expect(index.rows?.[0]?.indexdef).toContain(
      '(tenant_id, organization_id, facility_id)',
    );
    expect(rls.rows).toEqual([{ relrowsecurity: true, policies: 1 }]);
    expect(foreign.error).toMatch(/foreign key/);
    expect(own.error).toBeUndefined();
    expect(moved.error).toMatch(/academic.version_immutable/);
    expect(retired.error).toBeUndefined();
    expect(deleted.error).toMatch(/foreign key/);
  });
});
