import { elevationPurposeFor } from '../auth/web-credentials/elevation-purpose-routes';
import { CancellationTermsController } from './cancellation-terms.controller';
import { attemptBillingStop } from './cancellation-billing-stop.helper';
import { journey } from './cancellation-journey.spec-helper';

jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: { bff: boolean }) => req.bff,
}));

it.each(['draft', 'publish'])(
  'FR-018b %s requests the broker purpose',
  (handler) => {
    expect(elevationPurposeFor(CancellationTermsController.name, handler)).toBe(
      'PLATFORM_TENANT_LIFECYCLE',
    );
  },
);

jest.setTimeout(180000);
it('AC1 two workers sharing a snapshot and withdrawal in every claim order', async () => {
  const { client, prisma, tenantId, path, cancel, founder, close } =
    await journey();
  try {
    await prisma.tenant_cancellation_policies.create({
      data: {
        tenant_id: tenantId,
        version: 1,
        notice_period_days: 1,
        appeal_period_days: 0,
        reactivation_window_days: 1,
        retained_paths: [],
        source_ref: 'fixture',
        state: 'approved',
        approved_by: founder,
        approved_at: new Date(),
        valid_from: new Date(Date.now() - 60000),
      },
    });
    for (const order of ['WAB', 'WBA', 'AWB', 'BWA', 'ABW', 'BAW']) {
      const { body } = await cancel(order);
      const where = { id: body.id, tenant_id: tenantId };
      const snapshot = await prisma.tenant_cancellations.findFirstOrThrow({
        where,
      });
      const sent: string[] = [];
      let release!: () => void;
      const provider = new Promise<void>((resolve) => {
        release = resolve;
      });
      const workers: Promise<unknown>[] = [];
      for (const action of order) {
        if (action === 'W') {
          const response = await client
            .post(`${path}/${body.id}/withdraw`)
            .expect(200);
          if (sent.length)
            expect(response.body.billing_stop_state).toBe('indeterminate');
        } else {
          let dispatched!: () => void;
          const started = new Promise<void>((resolve) => {
            dispatched = resolve;
          });
          const worker = attemptBillingStop(
            prisma,
            {
              stop: async ({ effectId }) => {
                sent.push(effectId);
                dispatched();
                await provider;
                return { outcome: 'stopped', ref: 'confirmed' };
              },
            },
            snapshot,
            null,
          );
          workers.push(worker);
          await Promise.race([started, worker]);
        }
      }
      release();
      await Promise.all(workers);
      expect(sent).toEqual(
        order.startsWith('W') ? [] : [snapshot.billing_stop_effect_id],
      );
      if (sent.length)
        expect(
          await prisma.tenant_cancellations.findFirstOrThrow({ where }),
        ).toMatchObject({ state: 'withdrawn', billing_stop_state: 'stopped' });
    }
  } finally {
    await close();
  }
});

it('AC2 same-key withdrawal discloses nothing without current ownership or step-up', async () => {
  const { client, session, prisma, tenantId, path, cancel, founder, close } =
    await journey();
  try {
    await prisma.tenant_cancellation_policies.create({
      data: {
        tenant_id: tenantId,
        version: 1,
        notice_period_days: 1,
        appeal_period_days: 0,
        reactivation_window_days: 1,
        retained_paths: [],
        source_ref: 'fixture',
        state: 'approved',
        approved_by: founder,
        approved_at: new Date(),
        valid_from: new Date(Date.now() - 60000),
      },
    });
    const { body } = await cancel('cancel-one');
    const withdraw = () =>
      client
        .post(`${path}/${body.id}/withdraw`)
        .set('Idempotency-Key', 'idem-0001')
        .send({});
    await withdraw().expect(200);
    expect(
      await prisma.idempotency_keys.count({ where: { tenant_id: tenantId } }),
    ).toBe(0);
    await withdraw().expect(200);
    for (const denied of [
      { ended: true },
      { fresh: false },
      { support: true },
    ]) {
      Object.assign(
        session,
        { ended: false, fresh: true, support: false },
        denied,
      );
      const response = await withdraw().expect(403);
      expect(response.body).not.toHaveProperty('billing_stop_state');
      expect(response.text).not.toContain(body.id);
    }
    expect(
      await prisma.tenant_cancellation_events.count({
        where: {
          tenant_id: tenantId,
          cancellation_id: body.id,
          fact: 'withdrawn',
        },
      }),
    ).toBe(1);
  } finally {
    await close();
  }
});

it('AC3 grant-only terms, separate publication, review, withdrawal and cutoff', async () => {
  const {
    client,
    session,
    prisma,
    tenantId,
    path,
    cancel,
    drafter,
    publisher,
    founder,
    close,
  } = await journey();
  try {
    session.person = drafter;
    const versions = `/platform/cancellation-terms/${tenantId}/versions`;
    const draft = () =>
      client.post(versions).send({
        intent_id: 'terms-one',
        notice_period_days: 1,
        appeal_period_days: 0,
        reactivation_window_days: 1,
        retained_paths: [],
        source_ref: 'fixture',
        effective_from: '2026-01-01T00:00:00Z',
      });
    session.bff = true;
    session.fresh = false;
    expect((await draft().expect(403)).body.code).toBe(
      'AUTH.ELEVATION.REQUIRED',
    );
    session.fresh = true;
    const { body: terms } = await draft().expect(201);
    expect((await draft().expect(201)).body.id).toBe(terms.id);
    const publish = () =>
      client
        .post(`${versions}/${terms.id}/publications`)
        .send({ reviewed_version: terms.version });
    await publish().expect(409);
    session.person = publisher;
    session.fresh = false;
    expect((await publish().expect(403)).body.code).toBe(
      'AUTH.ELEVATION.REQUIRED',
    );
    session.fresh = true;
    await publish().expect(201);
    await publish().expect(201);
    session.person = founder;
    const { body } = await cancel('cancel-two');
    const review = await client.get(path).expect(200);
    expect(review.body.scheduled).toMatchObject({
      id: body.id,
      effective_at: body.effective_at,
    });
    await client.post(`${path}/${body.id}/withdraw`).expect(200);
    const late = await cancel('cancel-three');
    const past = new Date(Date.now() - 1000);
    await prisma.tenant_cancellations.updateMany({
      where: { tenant_id: tenantId, id: late.body.id },
      data: { notice_ends_at: past, appeal_ends_at: past, effective_at: past },
    });
    await client.post(`${path}/${late.body.id}/withdraw`).expect(409);
  } finally {
    await close();
  }
});
