import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { Row } from '../common/testing/in-memory-where';
import {
  bindTenant,
  createOnboardingApp,
  createWorld,
  FOREIGN_TENANT,
  FOUNDER,
  INITIALIZE_BODY,
  OTHER_USER,
  reset,
  seedState,
  TENANT,
} from './onboarding-state-adoption.spec-helper';

/**
 * features/feature-37-tenant-isolation.md FR-004.a (BM-154): a user's own
 * onboarding_state row written before their tenant existed is adopted.
 */

const SAVED = {
  current_step: 3,
  completed_steps: ['0', '1', '2'],
  metadata: { schoolName: 'Acacia' },
};

const ANALYTICS_BODY = {
  persona: 'school_admin',
  current_step: 4,
  total_steps: 11,
  completed_steps: [0, 1, 2, 3],
  skipped_steps: [],
  correlation_id: '6f1c2a52-3b0e-4c7d-9f55-0b6d1c0a9e11',
  metadata: { schoolName: 'Acacia' },
};

describe('a user’s own onboarding state from before the tenant (HTTP)', () => {
  const world = createWorld();
  let app: INestApplication;

  beforeAll(async () => {
    app = await createOnboardingApp(world);
  });
  afterAll(() => app.close());
  beforeEach(() => reset(world));

  const http = () => request(app.getHttpServer());
  const save = (body: object) =>
    http().patch('/organization/onboarding-state').send(body);
  const writes = {
    'PATCH /organization/onboarding-state': () => save({ current_step: 4 }),
    'POST /analytics/onboarding/state': () =>
      http().post('/analytics/onboarding/state').send(ANALYTICS_BODY),
    'POST /organization/onboarding-complete': () =>
      http().post('/organization/onboarding-complete'),
  };
  const writeNames = Object.keys(writes) as (keyof typeof writes)[];

  /** The ids each onboarding-state list or latest read returns. */
  const readIds = async () => {
    const list = async (path: string) =>
      (
        (await http().get(path).expect(200)).body as { data: { id: string }[] }
      ).data.map((row) => row.id);
    const one = async (path: string) =>
      ((await http().get(path).expect(200)).body as { id?: string }).id ?? null;
    return {
      state: await list('/onboarding/state'),
      status: await list('/onboarding/status'),
      incomplete: await one('/onboarding/incomplete-state'),
      analytics: await one('/analytics/onboarding/incomplete'),
    };
  };
  const nothing = {
    state: [],
    status: [],
    incomplete: null,
    analytics: null,
  };
  const only = (row: Row) => ({
    state: [row.id],
    status: [row.id],
    incomplete: row.id,
    analytics: row.id,
  });

  /** Saved through the product with no tenant, then the tenant exists. */
  const founderWithSavedRow = async () => {
    await save(SAVED).expect(200);
    expect(world.states).toHaveLength(1);
    expect(world.states[0].tenant_id ?? null).toBeNull();
    bindTenant(world);
    return world.states[0];
  };

  describe('the founder continues where they left off', () => {
    it('POST /organization/initialize succeeds and takes the saved row', async () => {
      await save(SAVED).expect(200);
      const id = world.states[0].id;

      await http()
        .post('/organization/initialize')
        .send(INITIALIZE_BODY)
        .expect(201);

      expect(world.states).toHaveLength(1);
      expect(world.states[0]).toMatchObject({ id, tenant_id: TENANT });
      expect(world.states[0].metadata).toMatchObject({ schoolName: 'Acacia' });
    });

    it('every read returns the saved row and writes nothing', async () => {
      const row = await founderWithSavedRow();

      expect(await readIds()).toEqual(only(row));
      expect(row.tenant_id ?? null).toBeNull();
      expect(world.updates).toEqual([]);
    });

    it('GET /organization/onboarding-state returns the finished row itself', async () => {
      const row = await founderWithSavedRow();
      row.completed_at = new Date(Date.UTC(2026, 0, 2));

      const response = await http()
        .get('/organization/onboarding-state')
        .expect(200);

      expect((response.body as { id: string }).id).toBe(row.id);
    });

    it('a save sets the tenant in the same statement as the change', async () => {
      const row = await founderWithSavedRow();

      await writes['PATCH /organization/onboarding-state']().expect(200);

      expect(world.states).toHaveLength(1);
      expect(row).toMatchObject({ tenant_id: TENANT, current_step: 4 });
      expect(row.metadata).toEqual({ schoolName: 'Acacia' });
      expect(world.updates).toHaveLength(1);
      expect(world.updates[0]).toMatchObject({
        tenant_id: TENANT,
        current_step: 4,
      });
    });

    it('the analytics save takes the row instead of refusing it', async () => {
      const row = await founderWithSavedRow();

      await writes['POST /analytics/onboarding/state']().expect(201);

      expect(world.states).toHaveLength(1);
      expect(row).toMatchObject({ tenant_id: TENANT, current_step: 4 });
    });

    it('completion takes the row', async () => {
      const row = await founderWithSavedRow();

      await writes['POST /organization/onboarding-complete']().expect(201);

      expect(row.tenant_id).toBe(TENANT);
      expect(row.completed_at).toBeInstanceOf(Date);
    });
  });

  describe("another tenant's row is never adopted", () => {
    const foreignRow = () => {
      bindTenant(world);
      return seedState(world, { tenant_id: FOREIGN_TENANT });
    };

    it('stays invisible to every read', async () => {
      const row = foreignRow();

      expect(await readIds()).toEqual(nothing);
      const response = await http()
        .get('/organization/onboarding-state')
        .expect(200);
      expect((response.body as { id: string }).id).not.toBe(row.id);
    });

    it.each(writeNames)('%s refuses with 409, row unchanged', async (name) => {
      const row = foreignRow();
      const before = { ...row };

      const response = await writes[name]().expect(409);

      expect((response.body as { message: string }).message).toBe(
        'Onboarding state conflicts with an existing record',
      );
      expect(world.states).toEqual([before]);
    });

    it("another user's row with no tenant is neither read nor taken", async () => {
      bindTenant(world);
      const theirs = seedState(world, { user_id: OTHER_USER });
      const before = { ...theirs };

      expect(await readIds()).toEqual(nothing);
      await save({ current_step: 2 }).expect(200);
      await writes['POST /analytics/onboarding/state']().expect(201);

      expect(theirs).toEqual(before);
      expect(world.states.map((row) => row.user_id)).toEqual([
        OTHER_USER,
        FOUNDER,
      ]);
    });
  });

  describe('a label holder whose tenant exists before any row: unchanged', () => {
    it('saves, reads and completes a row in that tenant', async () => {
      bindTenant(world);

      await save({ current_step: 2 }).expect(200);
      expect(world.states).toHaveLength(1);
      expect(world.states[0]).toMatchObject({ tenant_id: TENANT });
      expect(await readIds()).toEqual(only(world.states[0]));
      await writes['POST /organization/onboarding-complete']().expect(201);
      expect(world.states).toHaveLength(1);
      expect(world.states[0].completed_at).toBeInstanceOf(Date);
    });
  });

  describe('an impersonated session adopts nothing', () => {
    const impersonated = async () => {
      const row = await founderWithSavedRow();
      world.session.impersonationSessionId =
        'e0000000-0000-4000-8000-000000000001';
      return row;
    };

    it('reads no row with no tenant', async () => {
      const row = await impersonated();

      expect(await readIds()).toEqual(nothing);
      row.completed_at = new Date(Date.UTC(2026, 0, 2));
      const response = await http()
        .get('/organization/onboarding-state')
        .expect(200);
      expect((response.body as { id: string }).id).not.toBe(row.id);
    });

    it.each(writeNames)('%s refuses with 409, row unchanged', async (name) => {
      const row = await impersonated();
      const before = { ...row };

      await writes[name]().expect(409);

      expect(world.states).toEqual([before]);
    });

    it('POST /organization/initialize (resume) takes nothing', async () => {
      await save(SAVED).expect(200);
      bindTenant(world, 'owner');
      world.session.impersonationSessionId =
        'e0000000-0000-4000-8000-000000000001';
      const before = { ...world.states[0] };

      await http()
        .post('/organization/initialize')
        .send(INITIALIZE_BODY)
        .expect(409);

      expect(world.states).toEqual([before]);
    });
  });
});
