/**
 * FR-013 (BP-TENANT-PROVISION-001): the portal provisioning client sends one
 * intent id as both `Idempotency-Key` and `intent_id`, never sends a role,
 * owner or subject field, and classifies failures by envelope code only.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import {
  getProvisioningIntent,
  provisionTenant,
  publishedLifecycleTransitions,
  type ProvisionTenantRequest,
} from '@/lib/api/platform-tenant-lifecycle';
import { classifyFailure } from '@/pages/platform/tenant-lifecycle/tenant-lifecycle-copy';

const INTENT = '7f0f4d8e-1c2b-4a5d-9e6f-0a1b2c3d4e5f';
const request: ProvisionTenantRequest = {
  owner_contact_email: 'principal@example-hill.example',
  country_code: 'KE',
  institution_type: 'secondary_school',
  institution_name: 'Example Hill School',
  legal_ack: true,
  topology: 'STANDALONE',
  intent_id: INTENT,
};

const envelope = (code: string, status = 409) => ({ response: { status, data: { error: { code } } } });

describe('FR-013 provisioning client', () => {
  beforeEach(() => {
    api.post.mockReset();
    api.get.mockReset();
  });

  it('sends the intent id as the Idempotency-Key header and the body intent_id', async () => {
    api.post.mockResolvedValue({ data: { tenant_id: null, organization_ids: [], state: 'PENDING', recovery_hint: 'x' } });
    await provisionTenant(request);
    const [path, body, config] = api.post.mock.calls[0];
    expect(path).toBe('/platform/tenants/provision');
    expect(body.intent_id).toBe(INTENT);
    expect(config.headers['Idempotency-Key']).toBe(INTENT);
  });

  it('never puts a role, owner or subject key on the wire', async () => {
    api.post.mockResolvedValue({ data: { tenant_id: null, organization_ids: [], state: 'PENDING', recovery_hint: null } });
    const injected = { ...request, role: 'OWNER', owner_id: 'x', subject: 'y', provider_subject: 'z' };
    await provisionTenant(injected as ProvisionTenantRequest);
    const body = api.post.mock.calls[0][1] as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(
      ['country_code', 'institution_name', 'institution_type', 'intent_id', 'legal_ack', 'owner_contact_email', 'topology'].sort()
    );
  });

  it('a replay of the same request sends the identical body and key', async () => {
    api.post.mockResolvedValue({ data: { tenant_id: 't', organization_ids: ['o'], state: 'COMMITTED', recovery_hint: null } });
    await provisionTenant(request);
    await provisionTenant(request);
    expect(api.post.mock.calls[0]).toEqual(api.post.mock.calls[1]);
  });

  it('reads the intent status by its encoded reference', async () => {
    api.get.mockResolvedValue({ data: { tenant_id: null, organization_ids: [], state: 'FAILED', recovery_hint: 'r' } });
    const view = await getProvisioningIntent(INTENT);
    expect(api.get).toHaveBeenCalledWith(`/platform/tenants/provision/${INTENT}`);
    expect(view.state).toBe('FAILED');
  });

  it('classifies by envelope code, and a lost response as not confirmed', () => {
    expect(classifyFailure(new Error('Network Error'), 'provisioning').kind).toBe('unconfirmed');
    expect(classifyFailure(envelope('AUTH.ROLE.INSUFFICIENT', 403), 'provisioning').kind).toBe('denied');
    expect(classifyFailure(envelope('TENANT.PROVISION.SUBJECT_CONFLICT'), 'provisioning').kind).toBe('refused');
    expect(classifyFailure(envelope('TENANT.PROVISION.PROFILE_INVALID', 422), 'provisioning').kind).toBe('invalid');
    expect(classifyFailure(envelope('TENANT.PROVISION.VERIFIER_UNAVAILABLE', 503), 'provisioning').kind).toBe('unavailable');
    expect(classifyFailure(envelope('IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST'), 'provisioning').kind).toBe('reused');
    expect(classifyFailure(envelope('RELEASE.OPERATION.DISABLED', 404), 'provisioning').kind).toBe('unavailable');
  });

  it('does not read the HTTP status: a 403 without a code is a plain failure, not denied', () => {
    expect(classifyFailure({ response: { status: 403, data: {} } }, 'provisioning').kind).toBe('error');
  });

  it('offers no lifecycle transition the server has not published (deny by default)', () => {
    expect(publishedLifecycleTransitions(null)).toEqual([]);
    expect(
      publishedLifecycleTransitions({
        tenant_id: 't',
        version: 2,
        from_state: 'SUSPENDED',
        to_state: 'ARCHIVED',
        effective_at: '2026-11-10T00:00:00Z',
        recorded_at: '2026-11-10T00:00:01Z',
      })
    ).toEqual([]);
  });
});
