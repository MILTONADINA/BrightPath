import {
  WEBHOOK_SIGNATURE_CONTRACT,
  buildEventBody,
  buildSignedHeaders,
  signWebhook,
  verifyWebhookSignature,
} from '../common/graph-provider-webhook-delivery-policy-helper';

const SECRET = `bpwhsec_${Buffer.alloc(32, 3).toString('base64')}`;

describe('FR-005 stable event id, schema version, minimised payload and signed timestamp', () => {
  const body = buildEventBody({
    eventId: 'evt-stable',
    eventType: 'attendance.marked',
    schemaVersion: '1',
    occurredAt: '2026-11-10T00:00:00.000Z',
    data: { class_id: 'c-1' },
  });

  it('FR-005 BP-BLUEPRINT-0460-001: the envelope carries the event id and schema version in canonical bytes', () => {
    expect(JSON.parse(body)).toEqual({
      id: 'evt-stable',
      type: 'attendance.marked',
      schema_version: '1',
      occurred_at: '2026-11-10T00:00:00.000Z',
      data: { class_id: 'c-1' },
    });
    expect(body).toBe(
      '{"data":{"class_id":"c-1"},"id":"evt-stable","occurred_at":"2026-11-10T00:00:00.000Z","schema_version":"1","type":"attendance.marked"}',
    );
  });

  it('FR-005 BP-BLUEPRINT-0460-001: the timestamp is inside the signed material, so changing it breaks the signature', () => {
    const headers = buildSignedHeaders('evt-stable', 1_800_000_000, body, [
      SECRET,
    ]);
    const forged = { ...headers, 'webhook-timestamp': '1800000100' };
    expect(verifyWebhookSignature(SECRET, headers, body, 1_800_000_000)).toBe(
      true,
    );
    expect(verifyWebhookSignature(SECRET, forged, body, 1_800_000_100)).toBe(
      false,
    );
  });

  it('FR-005 BP-BLUEPRINT-0460-001: publishes the v1 contract with a stable test vector', () => {
    expect(WEBHOOK_SIGNATURE_CONTRACT.signedContent).toBe(
      '{webhook-id}.{webhook-timestamp}.{raw-body}',
    );
    const sig = signWebhook(SECRET, 'evt-stable', 1_800_000_000, '{}');
    expect(sig.startsWith('v1,')).toBe(true);
    expect(signWebhook(SECRET, 'evt-stable', 1_800_000_000, '{}')).toBe(sig);
  });
});
