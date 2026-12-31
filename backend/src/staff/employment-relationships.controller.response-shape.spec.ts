import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { SCOPE } from './employment-case-shape.spec-helper';
import { EmploymentRelationshipsController } from './employment-relationships.controller';
import { EmploymentRelationshipsReadService } from './employment-relationships-read.service';
import {
  employmentWorld,
  shapeEncryption,
} from './employment-relationships-shape.spec-helper';
import { ACTOR, ORG, TENANT, rowId } from './staff-memory-prisma.spec-helper';

/** INV-CONTRACT-023: writes return stored rows; reads return the minimized projection. */
describe('INV-CONTRACT-023 employment relationship responses match their published DTOs', () => {
  it('create: open-ended and bounded employments, and a replay', async () => {
    const { create, newIntent } = employmentWorld();
    const intent = newIntent();
    const first = await create(intent);
    const replay = await create(intent);
    expect(replay.employment.id).toBe(first.employment.id);
    const other = employmentWorld();
    const bounded = await other.create(other.newIntent(), {
      effective_to: '2026-12-31',
      terms_ref: 'terms-1',
    });
    expect(bounded.employment.effective_to).not.toBeNull();
    for (const body of [first, replay, bounded]) {
      expect(
        routeResponseMismatches(
          EmploymentRelationshipsController,
          'create',
          body,
        ),
      ).toEqual([]);
    }
  });

  it('addVersion: an appended version and its replay', async () => {
    const { terms, create, newIntent } = employmentWorld();
    const { employment } = await create(newIntent());
    const dto = {
      intent_id: newIntent(),
      expected_version: 1,
      effective_from: '2026-02-01',
      proof_class: 'paper_held_by_school' as const,
      proof_issuer: 'School office',
      proof_date: '2026-01-20',
      reason: 'Hours changed',
    };
    const add = () =>
      terms.addVersion(TENANT, SCOPE, employment.id as string, dto, ACTOR);
    const version = await add();
    const replay = await add();
    expect(version.prior_version_id).not.toBeNull();
    for (const body of [version, replay]) {
      expect(
        routeResponseMismatches(
          EmploymentRelationshipsController,
          'addVersion',
          body,
        ),
      ).toEqual([]);
    }
  });

  it('list and findOne: pages with and without a cursor, and one projection', async () => {
    const { db, create, newIntent } = employmentWorld();
    const { employment } = await create(newIntent());
    const second = employmentWorld();
    db.seed('hr_employments', { tenant_id: TENANT, organization_id: ORG });
    db.seed('hr_staff_assignments', {
      tenant_id: TENANT,
      organization_id: ORG,
      employment_id: employment.id,
    });
    db.seed(
      'hr_staff_assignments',
      { tenant_id: TENANT, organization_id: ORG, employment_id: employment.id },
      true,
    );
    const reads = new EmploymentRelationshipsReadService(
      db.client(),
      shapeEncryption(),
    );
    const roles: string[] = [];
    const firstPage = await reads.list(TENANT, SCOPE, { limit: 1 }, roles);
    const lastPage = await reads.list(TENANT, SCOPE, { limit: 10 }, roles);
    const empty = await new EmploymentRelationshipsReadService(
      second.db.client(),
      shapeEncryption(),
    ).list(TENANT, SCOPE, {}, roles);
    expect(firstPage.meta.nextCursor).not.toBeNull();
    expect(lastPage.meta.nextCursor).toBeNull();
    for (const body of [firstPage, lastPage, empty]) {
      expect(
        routeResponseMismatches(
          EmploymentRelationshipsController,
          'list',
          body,
        ),
      ).toEqual([]);
    }
    const one = await reads.findOne(
      TENANT,
      SCOPE,
      employment.id as string,
      roles,
    );
    expect(one.assignments).toHaveLength(2);
    expect(
      routeResponseMismatches(
        EmploymentRelationshipsController,
        'findOne',
        one,
      ),
    ).toEqual([]);
  });

  it('findOne: each assignment carries its earliest ending, so a revoked one never reads as open-ended', async () => {
    const { db, create, newIntent } = employmentWorld();
    const { employment } = await create(newIntent());
    const here = { tenant_id: TENANT, organization_id: ORG };
    const [revoked, open] = [1, 2].map(() =>
      db.seed('hr_staff_assignments', {
        ...here,
        employment_id: employment.id,
      }),
    );
    const revoker = rowId();
    for (const [day, actor] of [
      ['2026-09-01', rowId()],
      ['2026-05-01', revoker],
    ]) {
      db.seed('hr_staff_assignment_endings', {
        ...here,
        assignment_id: revoked.id,
        effective_at: new Date(`${day}T00:00:00Z`),
        actor_id: actor,
        created_at: new Date('2026-04-30T09:00:00Z'),
      });
    }
    const reads = new EmploymentRelationshipsReadService(
      db.client(),
      shapeEncryption(),
    );
    const one = await reads.findOne(TENANT, SCOPE, employment.id as string, []);
    const byId = new Map(
      (one.assignments as { id: string; ending?: object }[]).map((a) => [
        a.id,
        a,
      ]),
    );
    expect(byId.get(revoked.id as string)?.ending).toEqual({
      effective_at: new Date('2026-05-01T00:00:00Z'),
      recorded_by: revoker,
      recorded_at: new Date('2026-04-30T09:00:00Z'),
    });
    expect(byId.get(open.id as string)).not.toHaveProperty('ending');
    expect(
      routeResponseMismatches(
        EmploymentRelationshipsController,
        'findOne',
        one,
      ),
    ).toEqual([]);
  });
});
