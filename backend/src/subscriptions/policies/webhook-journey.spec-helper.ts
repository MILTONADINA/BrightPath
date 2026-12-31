import type { INestApplication } from '@nestjs/common';
import request from 'supertest';

/** Feature 76 FR-014, on the same migrated database and stored operator grants. */
export async function webhookJourney(
  app: INestApplication,
  author: string,
  reviewer: string,
  outsider: string,
) {
  const base = '/platform/webhook-event-types';
  const api = request(app.getHttpServer() as Parameters<typeof request>[0]);
  const post = (path: string, person: string, body: object) =>
    api.post(`${base}/${path}`).set('x-test-user', person).send(body);
  const event_type = 'school.changed';
  const key = { event_type, source_version: 1 };
  const source = {
    ...key,
    schema_version: 'v1',
    payload_contract_ref: 'contract',
    allowed_fields: ['status'],
    data_classes: ['public'],
    max_payload_bytes: 1000,
    valid_from: '2025-01-01T00:00:00Z',
    valid_until: '2099-01-01T00:00:00Z',
    provenance_ref: 'origin',
    reason: 'test',
  };
  await post('sources', outsider, source).expect(403);
  await post('sources', outsider, source)
    .set('x-test-role', 'platform_admin')
    .expect(403);
  await post('sources', author, source)
    .set('x-test-actor', reviewer)
    .expect(403);
  await post('sources', author, source)
    .set('x-test-tenant', 'other')
    .expect(403);
  for (const proof of ['missing', 'expired'])
    await post('sources', author, source)
      .set('x-test-proof', proof)
      .expect(403);
  await post('sources', author, {
    ...source,
    payload_contract_ref: 'account-123456789012',
  }).expect(400);
  await post('sources', author, {
    ...source,
    allowed_fields: ['account_1234567890'],
  }).expect(400);
  await post('sources', author, source).expect(201);
  await post('sources', author, source).expect(201);
  const sources = await api
    .get(`${base}/sources`)
    .set('x-test-user', reviewer)
    .expect(200);
  expect(
    (sources.body as { items: { event_type: string }[] }).items.filter(
      (row: { event_type: string }) => row.event_type === event_type,
    ),
  ).toHaveLength(1);
  const decision = {
    ...key,
    decision: 'reviewed',
    review_ref: 'review',
    reason: 'test',
  };
  await post('sources/decisions', author, decision).expect(409);
  await post('sources/decisions', reviewer, decision).expect(201);
  await post('sources/publications', author, key).expect(201);
  await post('withdrawal-requests', author, {
    event_type,
    reason: 'stop',
  }).expect(201);
  await post('withdrawals', author, { event_type }).expect(403);
  await post('withdrawals', reviewer, { event_type }).expect(201);
  await post('withdrawals', reviewer, { event_type }).expect(201);
  const list = await api.get(base).set('x-test-user', author).expect(200);
  expect((list.body as { items: object[] }).items).toContainEqual(
    expect.objectContaining({ event_type, state: 'withdrawn', version: 2 }),
  );
}
