import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { CommDispatchDto } from '../dto/comm-dispatch.dto';
import {
  ACTOR,
  TENANT,
  SCHOOL,
  LINK_A,
  USER_A,
  USER_B,
} from './comm-outbox-fake.spec-helper';
import {
  referenceFixture,
  REQUEST,
  MESSAGE_REF,
  AUTHOR,
} from './comm-dispatch-reference.spec-helper';
import { claimOutboxRows } from './comm-outbox-transition.helper';
import { CommDispatchCapabilityGuard } from './comm-dispatch-capability.guard';
import { CommDispatchAcceptController } from './comm-dispatch-accept.controller';
import { routeContext } from '../../common/testing/app-module-routes.spec-helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import {
  gateOperation,
  indexCatalogue,
} from '../../common/release-operation-catalogue.helper';

const sandbox = () => ({
  provider: 'sandbox',
  send: jest.fn(async () => ({
    accepted: true,
    providerReference: 'sandbox-ref',
  })),
});
const OTHER = '00000000-0000-4000-8000-000000000099';
const DENIED = { code: ErrorCode.OPERATION_NOT_PERMITTED };

describe('FR-023 (in-memory fixture and in-process lease expiry; real PostgreSQL and process death are proved by comm-outbox-worker-death.postgres.integration.spec.ts) BP-COMMS-PROVIDER-CHANNEL-001 BP-BLUEPRINT-0301-R02-AC-001 BP-BLUEPRINT-0478-R04-AC-001 reference acceptance', () => {
  it('keeps reference-dispatch queue payloads content-free and resolves accepted content for sending', async () => {
    const f = await referenceFixture();
    await f.service.accept(TENANT, ACTOR, REQUEST);
    expect(f.messages[0].body_sanitized).toBe('Meeting tomorrow');
    expect(f.outbox).toHaveLength(2);
    for (const row of f.outbox) {
      expect(row.body ?? null).toBeNull();
      expect(JSON.stringify(row)).not.toContain('Meeting tomorrow');
      expect(row.message_id).toBe(MESSAGE_REF);
    }
    const provider = sandbox();
    await (await f.worker(provider)).drain();
    expect(provider.send).toHaveBeenCalledTimes(2);
    expect(provider.send).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Meeting tomorrow' }),
    );
    expect(JSON.stringify(f.outbox)).not.toContain('Meeting tomorrow');
  });

  it.each(['tenant_id', 'organization_id', 'sender_principal_id', 'purpose'])(
    'never sends accepted content with a mismatched %s',
    async (field) => {
      const f = await referenceFixture();
      await f.service.accept(TENANT, ACTOR, REQUEST);
      f.messages[0][field] = OTHER;
      const provider = sandbox();
      await (await f.worker(provider)).drain();
      expect(provider.send).not.toHaveBeenCalled();
      expect(f.outbox.every((row) => row.state === 'suppressed')).toBe(true);
    },
  );

  it('checks the accepted content against current budget limits without a queued body', async () => {
    const f = await referenceFixture();
    await f.service.accept(TENANT, ACTOR, REQUEST);
    for (const row of f.outbox) row.body = null;
    f.budgets[0].max_bytes_per_message = 1;
    const provider = sandbox();
    await (await f.worker(provider)).drain();
    expect(provider.send).not.toHaveBeenCalled();
    expect(f.outbox.map((row) => row.suppression_reason)).toEqual([
      'BUDGET_NOT_CURRENT',
      'BUDGET_NOT_CURRENT',
    ]);
  });

  it('attack: a sender in school A cannot dispatch a school-B audience', async () => {
    const f = await referenceFixture();
    f.definitions[0].organization_id = OTHER;
    await expect(
      f.service.accept(TENANT, ACTOR, REQUEST),
    ).rejects.toMatchObject(DENIED);
    expect(f.messages).toEqual([]);
    expect(f.outbox).toEqual([]);
  });

  it('attack: a restricted recipient is skipped by the server without identifying that recipient', async () => {
    const f = await referenceFixture();
    f.blocks.push({
      tenant_id: TENANT,
      blocker_id: USER_A,
      blockee_id: AUTHOR,
      state: 'active',
    });
    const result = await f.service.accept(TENANT, ACTOR, REQUEST);
    expect(f.outbox).toHaveLength(1);
    expect(f.outbox[0].recipient_relationship_id).not.toBe(LINK_A);
    expect(result.operation_refs).toHaveLength(1);
    expect(JSON.stringify(result)).not.toContain(USER_A);
    expect(JSON.stringify(result)).not.toContain(LINK_A);
  });

  it('attack: fifty replays and concurrent drains retain the same dispatch and never double-send', async () => {
    const f = await referenceFixture();
    const results = await Promise.all(
      Array.from({ length: 50 }, () =>
        f.service.accept(TENANT, ACTOR, REQUEST),
      ),
    );
    expect(results.filter((r) => !r.replayed)).toHaveLength(1);
    expect(new Set(results.map((r) => r.message_id))).toEqual(
      new Set([MESSAGE_REF]),
    );
    expect(
      results.every(
        (r) => r.operation_refs.join() === results[0].operation_refs.join(),
      ),
    ).toBe(true);
    expect(f.messages).toHaveLength(1);
    expect(f.operations).toHaveLength(2);
    expect(f.operations.map((o) => o.recipient_principal_id)).toEqual([
      USER_A,
      USER_B,
    ]);
    expect(f.outbox).toHaveLength(2);
    const provider = sandbox();
    const worker = await f.worker(provider);
    await Promise.all(Array.from({ length: 50 }, () => worker.drain()));
    expect(provider.send).toHaveBeenCalledTimes(2);
    expect(f.operations.map((r) => r.state)).toEqual(['accepted', 'accepted']);
    expect(f.operations.every((r) => r.state !== 'read')).toBe(true);
  });

  it('the concurrency fixture does not serialize transactions before an actual lock', async () => {
    const f = await referenceFixture();
    let releaseFirst: () => void = () => undefined;
    const paused = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });
    let enteredFirst: () => void = () => undefined;
    const entered = new Promise<void>((resolve) => {
      enteredFirst = resolve;
    });
    const first = f.db.$transaction(async () => {
      enteredFirst();
      await paused;
    });
    await entered;
    let secondEntered = false;
    const second = f.db.$transaction(async () => {
      secondEntered = true;
    });
    try {
      await new Promise<void>((resolve) => setImmediate(resolve));
      expect(secondEntered).toBe(true);
    } finally {
      releaseFirst();
      await Promise.all([first, second]);
    }
  });

  it.each([
    ['audience tenant', 'definitions', 'tenant_id'],
    ['audience owner', 'definitions', 'sender_principal_id'],
    ['source tenant', 'sources', 'tenant_id'],
    ['source sender', 'sources', 'sender_id'],
    ['source conversation', 'sources', 'conversation_id'],
  ] as const)(
    'attack: %s mismatch has the same non-disclosing refusal',
    async (_name, collection, key) => {
      const f = await referenceFixture();
      f[collection][0][key] = OTHER;
      await expect(
        f.service.accept(TENANT, ACTOR, REQUEST),
      ).rejects.toMatchObject(DENIED);
      expect(f.outbox).toEqual([]);
    },
  );

  it('attack: stored membership cannot cross the leaf school even when the capability is valid', async () => {
    const f = await referenceFixture();
    f.students[0].organization_id = OTHER;
    await expect(
      f.service.accept(TENANT, ACTOR, REQUEST),
    ).rejects.toMatchObject(DENIED);
    expect(f.outbox).toEqual([]);
  });

  it('attack: a departed sender cannot dispatch and a departed recipient is excluded', async () => {
    const sender = await referenceFixture();
    sender.participants[0].left_at = new Date();
    await expect(
      sender.service.accept(TENANT, ACTOR, REQUEST),
    ).rejects.toMatchObject(DENIED);
    const recipient = await referenceFixture();
    recipient.participants[1].left_at = new Date();
    const result = await recipient.service.accept(TENANT, ACTOR, REQUEST);
    expect(result.operation_refs).toHaveLength(1);
  });

  it('deduplicates a principal with multiple relationship aliases and refuses recipient identity changes after acceptance', async () => {
    const aliases = await referenceFixture();
    aliases.guardians[1].user_id = USER_A;
    await aliases.service.accept(TENANT, ACTOR, REQUEST);
    expect(aliases.operations).toHaveLength(1);
    const provider = sandbox();
    await (await aliases.worker(provider)).drain();
    expect(provider.send).toHaveBeenCalledTimes(1);
    const changed = await referenceFixture();
    await changed.service.accept(TENANT, ACTOR, REQUEST);
    changed.guardians[0].user_id = USER_B;
    // B consented for that child, so only the changed identity can refuse.
    changed.parentalConsents.push({
      ...changed.parentalConsents[1],
      student_id: changed.parentalConsents[0].student_id,
    });
    const other = sandbox();
    await (await changed.worker(other)).drain();
    expect(other.send).toHaveBeenCalledTimes(1);
    expect(changed.outbox[0].suppression_reason).toBe('AUTHORITY_NOT_CURRENT');
  });

  it('validates only message_ref/audience_ref/channels/intent_id; legacy body and lists are refused', async () => {
    expect(
      await validate(plainToInstance(CommDispatchDto, REQUEST), {
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    ).toEqual([]);
    const invalid = plainToInstance(CommDispatchDto, {
      ...REQUEST,
      body: 'forged',
      learner_refs: [OTHER],
      purpose: 'emergency_contact',
    });
    const errors = await validate(invalid, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property).sort()).toEqual([
      'body',
      'learner_refs',
      'purpose',
    ]);
  });

  it('acceptance/audience/operations/outbox/audit roll back together on audit failure', async () => {
    const f = await referenceFixture();
    f.failNext.audit = true;
    await expect(f.service.accept(TENANT, ACTOR, REQUEST)).rejects.toThrow(
      'audit write refused',
    );
    expect(f.messages).toEqual([]);
    expect(f.operations).toEqual([]);
    expect(f.outbox).toEqual([]);
    expect(f.audit).toEqual([]);
  });

  it('crash between acceptance and provider send resumes the same leased outbox after expiry', async () => {
    const f = await referenceFixture();
    const result = await f.service.accept(TENANT, ACTOR, REQUEST);
    const claimed = await claimOutboxRows(f.db, 50, new Date());
    expect(claimed).toHaveLength(2);
    for (const row of f.outbox) row.lease_expires_at = new Date(0);
    const provider = sandbox();
    await (await f.worker(provider)).drain();
    expect(provider.send).toHaveBeenCalledTimes(2);
    expect(f.messages[0].id).toBe(result.message_id);
    expect(f.operations.map((o) => o.id)).toEqual(result.operation_refs);
    expect(f.outbox.every((o) => o.state === 'accepted')).toBe(true);
  });

  it('the message restriction gate is reached through real acceptance, never a hand-set message_id', async () => {
    const f = await referenceFixture();
    const accepted = await f.service.accept(TENANT, ACTOR, REQUEST);
    f.restrictions.push({
      tenant_id: TENANT,
      scope: 'message',
      message_id: accepted.message_id,
      report_id: 'report',
      step_id: 'step',
      starts_at: new Date(0),
      expires_at: new Date('2999-01-01'),
    });
    f.steps.push({
      tenant_id: TENANT,
      report_id: 'report',
      id: 'step',
      seq: 1,
      kind: 'RESTRICTION',
    });
    const provider = sandbox();
    await (await f.worker(provider)).drain();
    expect(provider.send).not.toHaveBeenCalled();
    expect(f.outbox.map((o) => o.suppression_reason)).toEqual([
      'MODERATION_RESTRICTED',
      'MODERATION_RESTRICTED',
    ]);
  });

  it('rechecks a revoked capability and current recipient conversation relationship before a queued effect', async () => {
    const grant = await referenceFixture();
    await grant.service.accept(TENANT, ACTOR, REQUEST);
    grant.authority.allowed = false;
    const provider = sandbox();
    await (await grant.worker(provider)).drain();
    expect(provider.send).not.toHaveBeenCalled();
    expect(grant.outbox.map((o) => o.suppression_reason)).toEqual([
      'AUTHORITY_NOT_CURRENT',
      'AUTHORITY_NOT_CURRENT',
    ]);
    const member = await referenceFixture();
    await member.service.accept(TENANT, ACTOR, REQUEST);
    member.participants[1].left_at = new Date();
    const other = sandbox();
    await (await member.worker(other)).drain();
    expect(other.send).toHaveBeenCalledTimes(1);
  });

  it('the pre-interceptor current-grant guard refuses the next request after revocation and refuses impersonation', async () => {
    const f = await referenceFixture();
    const guard = new CommDispatchCapabilityGuard(f.db, {
      isGranted: () => Promise.resolve(f.authority.allowed),
    });
    const context = (extra = {}) =>
      routeContext(
        {
          binding: 'POST /api/v1/communication/dispatches',
          controller: CommDispatchAcceptController,
          handler: CommDispatchAcceptController.prototype.accept,
        },
        {
          user: { sub: ACTOR, tenant_id: TENANT, ...extra },
          body: REQUEST,
        },
      );
    await expect(guard.canActivate(context())).resolves.toBe(true);
    f.authority.allowed = false;
    await expect(guard.canActivate(context())).rejects.toMatchObject(DENIED);
    f.authority.allowed = true;
    await expect(
      guard.canActivate(
        context({ actorSub: OTHER, impersonationSessionId: OTHER }),
      ),
    ).rejects.toMatchObject(DENIED);
  });

  it('does not guess a locale or enable another channel or release operation', async () => {
    const f = await referenceFixture();
    f.definitions[0].locale = 'unreviewed';
    await expect(
      f.service.accept(TENANT, ACTOR, REQUEST),
    ).rejects.toBeInstanceOf(DomainException);
    const entry = RELEASE_CATALOGUE_ENTRIES.find(
      (e) => e.catalogue_operation_id === 'communication.dispatch.accept',
    );
    expect(entry?.scope_kind).toBe('TENANT_SCHOOL_RESOURCE');
    expect(entry?.gates).toContain('communication.dispatch');
    expect(
      gateOperation({
        binding: 'POST /api/v1/communication/dispatches',
        catalogue: indexCatalogue(RELEASE_CATALOGUE_ENTRIES),
        admitted: new Set(),
      }),
    ).toEqual({
      allow: false,
      code: 'RELEASE.OPERATION.DISABLED',
      reason: 'NOT_ADMITTED',
    });
    expect(SCHOOL).not.toBe(OTHER);
  });
});
