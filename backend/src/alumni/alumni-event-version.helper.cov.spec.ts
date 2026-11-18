import { ErrorCode } from '../common/errors/error-codes';
import { createAlumniEvent } from './alumni-event-version.helper';

const ctx = {
  tenantId: 'tenant-test-1',
  actorUserId: 'user-test-1',
  scope: { tenantWide: false, organizationIds: ['org-test-1'] },
};

function deps(tx: object, fee: unknown = null) {
  return {
    prisma: { $transaction: (fn: (client: object) => unknown) => fn(tx) },
    audit: { logAwait: jest.fn().mockResolvedValue(undefined) },
    ports: { feeObligation: jest.fn().mockResolvedValue(fee) },
  } as never;
}

const base = {
  organization_id: 'org-test-1',
  intent_id: 'idem-test-1',
  title: 'Tea',
  local_start: '2026-11-01T10:00',
};

describe('createAlumniEvent reference refusals', () => {
  const tx = {
    alumni_event_versions: { findFirst: jest.fn().mockResolvedValue(null) },
    alumni_event_locations: { findFirst: jest.fn().mockResolvedValue(null) },
    alumni_event_registration_policies: { findFirst: jest.fn().mockResolvedValue(null) },
  };

  it('refuses a provider session before any event row is written', async () => {
    await expect(createAlumniEvent(deps(tx), ctx as never, { ...base, provider_session_ref: 'sess-1' } as never)).rejects.toMatchObject({
      response: { code: ErrorCode.ALUMNI_EVENT_PROVIDER_SESSION_DISABLED },
    });
  });

  it('refuses an unknown location, policy and fee obligation', async () => {
    await expect(createAlumniEvent(deps(tx), ctx as never, { ...base, location_ref_id: 'loc-1' } as never)).rejects.toMatchObject({
      response: { code: ErrorCode.ALUMNI_EVENT_LOCATION_UNVALIDATED },
    });
    await expect(createAlumniEvent(deps(tx), ctx as never, { ...base, policy_version_id: 'pol-1' } as never)).rejects.toMatchObject({
      response: { code: ErrorCode.ALUMNI_EVENT_POLICY_REQUIRED },
    });
    tx.alumni_event_registration_policies.findFirst.mockResolvedValueOnce({ id: 'pol-1' });
    await expect(createAlumniEvent(deps(tx), ctx as never, { ...base, policy_version_id: 'pol-1', fee_obligation_ref: 'fee-1' } as never)).rejects.toMatchObject({
      response: { code: ErrorCode.ALUMNI_EVENT_FEE_OBLIGATION_UNRESOLVED },
    });
  });
});
