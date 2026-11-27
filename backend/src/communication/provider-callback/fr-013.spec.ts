import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ACTOR,
  ENQUEUE_INTENT,
  LINK_A,
  SCHOOL,
  TENANT,
  buildFake,
  type Fake,
  type Row,
} from '../outbox/comm-outbox-fake.spec-helper';
import { CommDispatchStateService } from '../outbox/comm-dispatch-state.service';
import { DenyAllCommCapabilityGrants } from '../outbox/comm-capability-grants';
import { CommProviderCallbackService } from './comm-provider-callback.service';
import {
  ListedProviderStatusVerifiers,
  NoConfiguredProviderStatusVerifiers,
  SandboxHmacStatusVerifier,
} from './comm-provider-status-verifier';
import { decideProviderStatus } from './comm-provider-status-rules.helper';
import {
  ACCOUNT,
  PROVIDER,
  SECRET,
  callbackService,
  deliver,
  signed,
  statusBody,
  withProviderStatusTables,
} from './comm-provider-status-fake.spec-helper';

/**
 * features/feature-09 FR-013 (BP-COMMS-PROVIDER-CHANNEL-001): one provider operation,
 * one truthful outcome. Written, not run (owner order 2026-11-10). Mutation proof per
 * case: remove the guard named in the case title and the case fails.
 */

const OTHER_SCHOOL = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
const EFFECT = '12121212-1212-4212-8212-121212121212';

function seedRow(fake: Fake, overrides: Row = {}): Row {
  const row: Row = {
    id: 'outbox-901',
    tenant_id: TENANT,
    organization_id: SCHOOL,
    channel: 'sms',
    purpose: 'guardian_messaging',
    recipient_relationship_id: LINK_A,
    body: 'Meeting at 9 tomorrow',
    reserved_segments: 1,
    state: 'indeterminate',
    suppression_reason: 'ACCEPTANCE_NOT_RECORDED',
    generation: 3,
    delivery_state: null,
    provider: PROVIDER,
    provider_account_ref: ACCOUNT,
    provider_reference: 'prov-ref-1',
    cost_minor: null,
    cost_currency: null,
    effect_id: EFFECT,
    batch_intent_id: ENQUEUE_INTENT,
    not_before: null,
    released_at: null,
    created_at: new Date('2026-11-12T07:00:00.000Z'),
    updated_at: new Date('2026-11-12T07:00:00.000Z'),
    ...overrides,
  };
  fake.outbox.push(row);
  return row;
}

function setup(overrides: Row = {}, supportsDelivery = true) {
  const fake = buildFake();
  const status = withProviderStatusTables(fake);
  const row = seedRow(fake, overrides);
  return {
    fake,
    status,
    row,
    service: callbackService(fake, supportsDelivery),
  };
}

describe('FR-013', () => {
  describe('provider callback authentication (signature, account provenance)', () => {
    it('refuses every callback when no verifier is configured (the default)', async () => {
      const fake = buildFake();
      withProviderStatusTables(fake);
      const service = new CommProviderCallbackService(
        fake.prisma as never,
        new NoConfiguredProviderStatusVerifiers(),
      );
      const body = statusBody();
      const { rawBody, headers } = signed(body);
      await expect(
        service.receive(PROVIDER, rawBody, headers, body),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('refuses a callback for a provider with no verifier, even with a valid signature', async () => {
      const { service } = setup();
      const body = statusBody();
      const { rawBody, headers } = signed(body);
      await expect(
        service.receive('other', rawBody, headers, body),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('refuses a wrong signature and changes nothing', async () => {
      const { service, row, status } = setup();
      await expect(
        deliver(service, statusBody(), Buffer.alloc(32, 9)),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(row.state).toBe('indeterminate');
      expect(status.events).toHaveLength(0);
    });

    it('refuses a correctly signed callback for another account (account provenance)', async () => {
      const { service, row } = setup();
      await expect(
        deliver(service, statusBody({ account_ref: 'someone-else' })),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(row.state).toBe('indeterminate');
    });

    it('refuses when the raw body was not captured', async () => {
      const { service } = setup();
      const body = statusBody();
      const { headers } = signed(body);
      await expect(
        service.receive(PROVIDER, undefined, headers, body),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('refuses a sandbox secret shorter than 32 bytes at construction', () => {
      expect(
        () =>
          new SandboxHmacStatusVerifier(
            PROVIDER,
            ACCOUNT,
            Buffer.alloc(8),
            true,
          ),
      ).toThrow();
    });
  });

  describe('authenticated status resolves the same indeterminate operation', () => {
    it('moves indeterminate to accepted by CAS, records acceptance evidence and an audit row', async () => {
      const { service, row, fake } = setup();
      const result = await deliver(service, statusBody({ cost: 'KES 0.8000' }));

      expect(result).toEqual({ outcome: 'applied' });
      expect(row.state).toBe('accepted');
      expect(row.generation).toBe(4);
      expect(row.status_resolved_at).toBeInstanceOf(Date);
      expect(String(row.cost_minor)).toBe('80');
      expect(row.cost_currency).toBe('KES');
      expect(fake.acceptances).toEqual([
        expect.objectContaining({
          tenant_id: TENANT,
          provider_reference: 'prov-ref-1',
          segments: 1,
        }),
      ]);
      expect(fake.audit).toEqual([
        expect.objectContaining({
          resource_id: row.id,
          tenant_id: TENANT,
          changes: expect.objectContaining({
            state: 'accepted',
            reason: 'RESOLVED_BY_AUTHENTICATED_STATUS',
          }),
        }),
      ]);
    });

    it('resolves by the echoed effect id when the row has no provider reference', async () => {
      const { service, row } = setup({
        provider_reference: null,
        suppression_reason: 'PROVIDER_OUTCOME_UNKNOWN',
      });
      const result = await deliver(
        service,
        statusBody({
          provider_reference: 'prov-late',
          client_reference: EFFECT,
        }),
      );
      expect(result.outcome).toBe('applied');
      expect(row.state).toBe('accepted');
      expect(row.provider_reference).toBe('prov-late');
    });

    it('keeps the row indeterminate when no provider reference exists for the evidence', async () => {
      const { service, row } = setup({ provider_reference: null });
      const result = await deliver(
        service,
        statusBody({ provider_reference: null, client_reference: EFFECT }),
      );
      expect(result.outcome).toBe('recorded');
      expect(row.state).toBe('indeterminate');
    });

    it('moves indeterminate + rejected to failed and releases the reservation', async () => {
      const { service, row, fake } = setup();
      await deliver(service, statusBody({ status: 'rejected' }));
      expect(row.state).toBe('failed');
      expect(row.released_at).toBeInstanceOf(Date);
      expect(fake.acceptances).toHaveLength(0);
    });

    it('records but never applies an unknown status', async () => {
      const { service, row } = setup();
      expect(await deliver(service, statusBody({ status: 'unknown' }))).toEqual(
        { outcome: 'recorded' },
      );
      expect(row.state).toBe('indeterminate');
    });

    it('records but never applies a status whose provider reference contradicts the row', async () => {
      const { service, row } = setup();
      const result = await deliver(
        service,
        statusBody({
          provider_reference: 'prov-other',
          client_reference: EFFECT,
        }),
      );
      expect(result.outcome).toBe('recorded');
      expect(row.state).toBe('indeterminate');
    });

    it('never matches an operation recorded under another provider account', async () => {
      const { service, row } = setup({
        provider_account_ref: 'sandbox-account-2',
      });
      expect((await deliver(service, statusBody())).outcome).toBe('recorded');
      expect(row.state).toBe('indeterminate');
    });

    it('returns 409 and commits no transition when the generation moved (CAS lost)', async () => {
      const { service, row, fake } = setup();
      const table = fake.prisma.comm_outbox as { updateMany: jest.Mock };
      table.updateMany.mockImplementationOnce(async () => ({ count: 0 }));
      await expect(deliver(service, statusBody())).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(row.state).toBe('indeterminate');
      expect(fake.acceptances).toHaveLength(0);
    });
  });

  describe('replay protection', () => {
    it('applies one event once; the same event again reads replayed and changes nothing', async () => {
      const { service, row, status } = setup();
      await deliver(service, statusBody());
      const generation = row.generation;
      const again = await deliver(service, statusBody());
      expect(again).toEqual({ outcome: 'replayed' });
      expect(row.generation).toBe(generation);
      expect(status.events).toHaveLength(1);
    });
  });

  describe('callback cannot skip eligibility or race the worker', () => {
    it.each(['queued', 'leased', 'dispatching', 'suppressed', 'failed'])(
      'records but never moves a %s row',
      async (state) => {
        const { service, row } = setup({ state });
        expect(
          (await deliver(service, statusBody({ status: 'delivered' }))).outcome,
        ).toBe('recorded');
        expect(row.state).toBe(state);
        expect(row.delivery_state).toBeNull();
      },
    );
  });

  describe('delivery is set only from an authenticated report of a provider that supports it', () => {
    it('sets delivered on an accepted row when the provider supports delivery reports', async () => {
      const { service, row } = setup({
        state: 'accepted',
        suppression_reason: null,
      });
      await deliver(service, statusBody({ status: 'delivered' }));
      expect(row.delivery_state).toBe('delivered');
      expect(row.state).toBe('accepted');
    });

    it('records but never sets delivered when the provider does not support delivery reports', async () => {
      const { service, row } = setup({ state: 'accepted' }, false);
      expect(
        (await deliver(service, statusBody({ status: 'delivered' }))).outcome,
      ).toBe('recorded');
      expect(row.delivery_state).toBeNull();
    });

    it('a reordered later accepted never overwrites a recorded delivery', async () => {
      const { service, row } = setup({
        state: 'accepted',
        delivery_state: 'delivered',
      });
      await deliver(
        service,
        statusBody({ event_ref: 'evt-2', status: 'accepted' }),
      );
      await deliver(
        service,
        statusBody({ event_ref: 'evt-3', status: 'undelivered' }),
      );
      expect(row.delivery_state).toBe('delivered');
    });

    it('the rules never produce a read state for any status', () => {
      for (const status of [
        'accepted',
        'delivered',
        'undelivered',
        'rejected',
        'unknown',
      ] as const) {
        for (const state of ['indeterminate', 'accepted']) {
          const decision = decideProviderStatus(
            { state, delivery_state: null, provider_reference: 'r' },
            status,
            true,
            'r',
          );
          // A read state is any `read...` token; ALREADY_* reason codes are not one.
          expect(JSON.stringify(decision)).not.toMatch(/(?<![a-z])read/i);
        }
      }
    });
  });

  describe('GET /communication/dispatches/{id}', () => {
    it('refuses by default: no grant source exists (communication.outbox.read)', async () => {
      const fake = buildFake();
      seedRow(fake);
      const service = new CommDispatchStateService(
        fake.prisma as never,
        new DenyAllCommCapabilityGrants(),
      );
      await expect(
        service.read(TENANT, ACTOR, ENQUEUE_INTENT, {
          organization_id: SCHOOL,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('projects per-recipient states with read and push never derived from provider state', async () => {
      const fake = buildFake();
      seedRow(fake, { state: 'accepted', delivery_state: 'delivered' });
      const service = new CommDispatchStateService(fake.prisma as never, {
        isGranted: async () => true,
      });
      const result = await service.read(TENANT, ACTOR, ENQUEUE_INTENT, {
        organization_id: SCHOOL,
      });
      expect(result.items).toEqual([
        expect.objectContaining({
          operation_ref: 'outbox-901',
          channel: 'sms',
          outcome: 'delivered',
          provider_accepted: true,
          delivered: true,
          pushed: null,
          read_acknowledged: null,
        }),
      ]);
      expect(JSON.stringify(result)).not.toContain('Meeting at 9');
      expect(JSON.stringify(result)).not.toContain('prov-ref-1');
    });

    it('reads a dispatch of another school as not found (tenant and school predicates)', async () => {
      const fake = buildFake();
      seedRow(fake);
      const service = new CommDispatchStateService(fake.prisma as never, {
        isGranted: async () => true,
      });
      await expect(
        service.read(TENANT, ACTOR, ENQUEUE_INTENT, {
          organization_id: OTHER_SCHOOL,
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('reports an indeterminate operation as indeterminate, never as accepted', async () => {
      const fake = buildFake();
      seedRow(fake);
      const service = new CommDispatchStateService(fake.prisma as never, {
        isGranted: async () => true,
      });
      const result = await service.read(TENANT, ACTOR, ENQUEUE_INTENT, {
        organization_id: SCHOOL,
      });
      expect(result.items[0]).toMatchObject({
        outcome: 'indeterminate',
        provider_accepted: false,
        delivered: null,
      });
    });
  });

  it('the listed registry returns only the named provider verifier', () => {
    const registry = new ListedProviderStatusVerifiers([
      new SandboxHmacStatusVerifier(PROVIDER, ACCOUNT, SECRET, false),
    ]);
    expect(registry.forProvider(PROVIDER)?.provider).toBe(PROVIDER);
    expect(registry.forProvider('x')).toBeNull();
  });
});
