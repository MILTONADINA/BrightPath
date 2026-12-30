import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { boundIdempotencyKey } from '../common/graph-typed-offline-policy-helper';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import type { TypedOfflineOperationIntakeDto } from './dto/typed-operation.dto';
import {
  TypedHandlerFacts,
  TypedOperationHandler,
  TypedOperationRegistry,
  classifyIntakeRefusals,
  typedEffectVerdict,
} from './typed-operation-intake.helper';
import {
  TypedIntakeCaller,
  TypedOperationIntakeService,
} from './typed-operation-intake.service';

// Isolated test identities only; no real tenant, school or key material.
const TENANT = '0b6f5d1e-7a3c-4f2b-9c1d-2e3f4a5b6c7d';
const SCHOOL = '1c7a6e2f-8b4d-4a3c-8d2e-3f4a5b6c7d8e';
const FOREIGN_SCHOOL = '2d8b7f3a-9c5e-4b4d-9e3f-4a5b6c7d8e9f';
const INTENT = '3e9c8a4b-ad6f-4c5e-af4a-5b6c7d8e9fa0';
const EFFECT = '4fad9b5c-be7a-4d6f-8a5b-6c7d8e9fa0b1';
const OP = 'fees.payment.initiate';
const RECON_OP = 'fees.payment.reconcile';
const NOW = new Date('2026-11-12T10:00:00Z');

function entry(id: string, over: Partial<CatalogueEntry> = {}): CatalogueEntry {
  return {
    catalogue_operation_id: id,
    operation_class: 'BUSINESS_HTTP',
    artifact_member: 'backend@sha256:test',
    binding: 'POST /sync/operations',
    client_versions: ['flutter@test'],
    requirement_id: 'BP-RELEASE-OPERATIONS-001',
    acceptance_ids: ['BP-BLUEPRINT-0385-R01-AC-001'],
    scope_kind: 'TENANT_SCHOOL',
    dependencies: [],
    data_class: 'financial',
    effect_class: 'ZERO_OR_ONE',
    idempotency: 'INTENT_ID',
    gates: ['profile', 'provider'],
    audit_policy: 'in-transaction',
    signals: ['operation_gate_denied_total'],
    recovery_path: 'runbook:queued-intent-after-revocation',
    purpose: 'initiate a fee payment',
    resource_scope: 'tenant+school+invoice',
    duty_separation: 'payer-not-approver',
    projection: 'payment.status',
    effect_time_revalidation: [
      'ENTITLEMENT',
      'RELATIONSHIP',
      'PROFILE',
      'PROVIDER_GATE',
    ],
    semantic_digest: `d:${id}`,
    ...over,
  };
}

const RECON_ENTRY = entry(RECON_OP, {
  operation_class: 'RECONCILIATION_RECOVERY',
  binding: 'POST /sync/operations#reconcile',
  boot_route_kind: 'RECONCILIATION',
  boot_rule: 'RECONCILE_INITIATED_ONLY',
  purpose: 'resolve an already-initiated payment',
  effect_time_revalidation: ['RELATIONSHIP'],
});

const VALID: TypedHandlerFacts = {
  entitlement_valid: true,
  relationship_valid: true,
  provider_gate_open: true,
  initiated_effect_id: null,
};

function handler(
  facts: Partial<TypedHandlerFacts> = {},
  withRecon = true,
): TypedOperationHandler & {
  apply: jest.Mock;
  reconcile: jest.Mock;
  deriveFacts: jest.Mock;
} {
  return {
    allow: {
      catalogue_operation_id: OP,
      payload_keys: ['invoice_id', 'amount'],
    },
    entry: entry(OP),
    reconciliation_entry: withRecon ? RECON_ENTRY : undefined,
    deriveFacts: jest.fn().mockResolvedValue({ ...VALID, ...facts }),
    apply: jest
      .fn()
      .mockResolvedValue({ effect_id: EFFECT, result: { status: 'PENDING' } }),
    reconcile: jest
      .fn()
      .mockResolvedValue({ effect_id: EFFECT, result: { status: 'SETTLED' } }),
  };
}

function dto(
  over: Partial<TypedOfflineOperationIntakeDto> = {},
): TypedOfflineOperationIntakeDto {
  const id = over.catalogue_operation_id ?? OP;
  return {
    intent_id: INTENT,
    catalogue_operation_id: id,
    idempotency_key: boundIdempotencyKey(id, INTENT),
    school_id: SCHOOL,
    authored_version: 'op-v1',
    base_version: null,
    dependency_versions: { invoice: 'v3' },
    payload: { invoice_id: 'inv-test-1', amount: '100.00' },
    state: 'sending',
    recovery: 'RETRY_SAME_INTENT',
    ...over,
  };
}

function caller(over: Partial<TypedIntakeCaller> = {}): TypedIntakeCaller {
  return {
    tenant_id: TENANT,
    actor_user_id: 'actor-test',
    roles: ['bursar'],
    role_scope: { tenantWide: false, organizationIds: [SCHOOL] },
    idempotency_header: boundIdempotencyKey(OP, INTENT),
    ...over,
  };
}

function build(
  opts: {
    handlers?: TypedOperationHandler[];
    profileOps?: string[];
    disabled?: boolean;
    schoolFound?: boolean;
  } = {},
) {
  const registry = new TypedOperationRegistry();
  for (const h of opts.handlers ?? []) registry.register(h);
  const prisma = {
    organizations: {
      findFirst: jest
        .fn()
        .mockResolvedValue(opts.schoolFound === false ? null : { id: SCHOOL }),
    },
    release_control_state: {
      findUnique: jest.fn().mockResolvedValue({ active_manifest_id: 'm-test' }),
    },
    release_profile_manifests: {
      findUnique: jest.fn().mockResolvedValue({
        manifest_id: 'm-test',
        tenant_ids: [TENANT],
        operation_ids: opts.profileOps ?? [OP],
        effective_from: new Date('2026-11-01T00:00:00Z'),
        effective_to: new Date('2026-12-01T00:00:00Z'),
      }),
    },
  };
  const disableState = {
    isDisabled: jest.fn().mockResolvedValue(opts.disabled === true),
  };
  const service = new TypedOperationIntakeService(
    prisma as never,
    registry,
    disableState as never,
  );
  return { service, prisma, registry };
}

async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(DomainException);
    return (e as DomainException).code;
  }
  throw new Error('expected a DomainException');
}

beforeAll(() =>
  jest.useFakeTimers({ now: NOW, doNotFake: ['nextTick', 'setImmediate'] }),
);
afterAll(() => jest.useRealTimers());

describe('FR-003 typed operation records only; the allowlist starts empty', () => {
  it('FR-003 the shipped registry is empty, so every operation answers 404 RELEASE.OPERATION.DISABLED', async () => {
    const { service, prisma } = build();
    expect(await codeOf(service.intake(dto(), caller()))).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
    expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
  });

  it('FR-003 an unregistered and a registered-but-unknown id get a byte-identical denial', async () => {
    const { service } = build({ handlers: [handler()] });
    const other = 'attendance.session.commit';
    const err = await service
      .intake(
        dto({ catalogue_operation_id: other }),
        caller({ idempotency_header: boundIdempotencyKey(other, INTENT) }),
      )
      .catch((e: DomainException) => e.getResponse());
    const empty = await build()
      .service.intake(dto(), caller())
      .catch((e: DomainException) => e.getResponse());
    expect(err).toEqual(empty);
  });

  it.each([['table'], ['url'], ['headers'], ['method']])(
    'FR-003 a generic marker %s in the payload is refused (400)',
    async (key) => {
      const { service } = build({ handlers: [handler()] });
      const code = await codeOf(
        service.intake(
          dto({ payload: { invoice_id: 'x', amount: '1', [key]: 'students' } }),
          caller(),
        ),
      );
      expect(code).toBe(ErrorCode.VALIDATION_FIELD_INVALID);
    },
  );

  it('FR-003 a generic payload is refused even for an operation that is not registered', async () => {
    const { service } = build();
    expect(
      await codeOf(
        service.intake(
          dto({ payload: { table: 'students', id: 'x' } }),
          caller(),
        ),
      ),
    ).toBe(ErrorCode.VALIDATION_FIELD_INVALID);
  });

  it('FR-003 an arbitrary (non-minimal) payload and a credential-looking key are refused', async () => {
    const { service } = build({ handlers: [handler()] });
    expect(
      await codeOf(
        service.intake(
          dto({ payload: { invoice_id: 'x', amount: '1', extra: 1 } }),
          caller(),
        ),
      ),
    ).toBe(ErrorCode.VALIDATION_FIELD_INVALID);
    expect(
      await codeOf(
        service.intake(
          dto({ payload: { invoice_id: 'x', access_token: 't' } }),
          caller(),
        ),
      ),
    ).toBe(ErrorCode.VALIDATION_FIELD_INVALID);
  });

  it('FR-003 the Idempotency-Key header must be bound to the operation and the intent', async () => {
    const { service } = build({ handlers: [handler()] });
    expect(
      await codeOf(
        service.intake(dto(), caller({ idempotency_header: 'random-key' })),
      ),
    ).toBe(ErrorCode.VALIDATION_FIELD_INVALID);
    expect(
      await codeOf(
        service.intake(dto(), caller({ idempotency_header: undefined })),
      ),
    ).toBe(ErrorCode.VALIDATION_FIELD_INVALID);
    expect(
      await codeOf(service.intake(dto({ idempotency_key: 'other' }), caller())),
    ).toBe(ErrorCode.VALIDATION_FIELD_INVALID);
  });

  it('FR-003 too many dependency versions or a non-string version is refused', async () => {
    const { service } = build({ handlers: [handler()] });
    const many = Object.fromEntries(
      Array.from({ length: 33 }, (_, i) => [`d${i}`, 'v1']),
    );
    expect(
      await codeOf(
        service.intake(dto({ dependency_versions: many }), caller()),
      ),
    ).toBe(ErrorCode.VALIDATION_FIELD_INVALID);
    const bad = { x: 1 } as unknown as Record<string, string>;
    expect(
      await codeOf(service.intake(dto({ dependency_versions: bad }), caller())),
    ).toBe(ErrorCode.VALIDATION_FIELD_INVALID);
  });

  it('FR-003 a school outside the caller scope, or of another tenant, is 404 and no effect runs', async () => {
    const h = handler();
    const { service, prisma } = build({ handlers: [h] });
    expect(
      await codeOf(
        service.intake(dto({ school_id: FOREIGN_SCHOOL }), caller()),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    const other = build({ handlers: [handler()], schoolFound: false });
    expect(await codeOf(other.service.intake(dto(), caller()))).toBe(
      ErrorCode.RESOURCE_NOT_FOUND,
    );
    expect(other.prisma.organizations.findFirst).toHaveBeenCalledWith({
      where: { id: SCHOOL, tenant_id: TENANT },
      select: { id: true },
    });
    expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
    expect(h.apply).not.toHaveBeenCalled();
  });

  it('FR-003 a registered, admitted, revalidated operation applies once with tenant and school scope', async () => {
    const h = handler();
    const { service } = build({ handlers: [h] });
    await expect(service.intake(dto(), caller())).resolves.toEqual({
      intent_id: INTENT,
      catalogue_operation_id: OP,
      outcome: 'APPLIED',
      effect_id: EFFECT,
      result: { status: 'PENDING' },
    });
    expect(h.apply).toHaveBeenCalledTimes(1);
    expect(h.apply.mock.calls[0][0]).toMatchObject({
      tenant_id: TENANT,
      school_id: SCHOOL,
    });
    expect(h.deriveFacts.mock.calls[0][0]).toMatchObject({
      tenant_id: TENANT,
      school_id: SCHOOL,
    });
  });

  it('FR-003 the registry refuses an incomplete entry, a duplicate and a non-least-privilege reconciliation', () => {
    const registry = new TypedOperationRegistry();
    expect(() =>
      registry.register({ ...handler(), entry: entry(OP, { purpose: '' }) }),
    ).toThrow();
    expect(() =>
      registry.register({
        ...handler(),
        entry: entry(OP, { effect_time_revalidation: ['ENTITLEMENT'] }),
      }),
    ).toThrow();
    expect(() =>
      registry.register({
        ...handler(),
        reconciliation_entry: entry(RECON_OP),
      }),
    ).toThrow();
    registry.register(handler());
    expect(() => registry.register(handler())).toThrow();
    expect(registry.size()).toBe(1);
  });

  it('FR-003 classifyIntakeRefusals: generic beats disabled, disabled beats other shape defects', () => {
    expect(
      classifyIntakeRefusals(['NOT_ALLOWLISTED', 'GENERIC_TABLE_PAYLOAD']),
    ).toEqual({ kind: 'REFUSE_SHAPE', refusals: ['GENERIC_TABLE_PAYLOAD'] });
    expect(
      classifyIntakeRefusals(['NOT_ALLOWLISTED', 'MISSING_VERSION']),
    ).toEqual({ kind: 'DISABLED' });
    expect(classifyIntakeRefusals([])).toEqual({ kind: 'ACCEPT' });
  });
});

describe('FR-009 effect-time revalidation with server-derived facts', () => {
  it('BP-BLUEPRINT-0385-R01-AC-001 revocation after queueing denies the delayed operation before its effect', async () => {
    for (const revoked of [
      { entitlement_valid: false },
      { provider_gate_open: false },
      { relationship_valid: false },
    ]) {
      const h = handler(revoked);
      const { service } = build({ handlers: [h] });
      expect(await codeOf(service.intake(dto(), caller()))).toBe(
        ErrorCode.OPERATION_NOT_PERMITTED,
      );
      expect(h.apply).not.toHaveBeenCalled();
      expect(h.reconcile).not.toHaveBeenCalled();
    }
  });

  it('BP-BLUEPRINT-0385-R01-AC-001 a profile that no longer admits the operation denies with 404 DISABLED before effect', async () => {
    const h = handler();
    const { service } = build({ handlers: [h], profileOps: [] });
    expect(await codeOf(service.intake(dto(), caller()))).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
    const disabled = build({ handlers: [handler()], disabled: true });
    expect(await codeOf(disabled.service.intake(dto(), caller()))).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
    expect(h.apply).not.toHaveBeenCalled();
  });

  it('FR-009 an unreadable release authority fails closed with 503', async () => {
    const h = handler();
    const { service, prisma } = build({ handlers: [h] });
    prisma.release_control_state.findUnique.mockRejectedValue(
      new Error('down'),
    );
    expect(await codeOf(service.intake(dto(), caller()))).toBe(
      ErrorCode.RELEASE_AUTHORITY_UNAVAILABLE,
    );
    expect(h.apply).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0386-R01-AC-001 profile revoked during an initiated payment: new effect denied, reconciliation of the original effect allowed', async () => {
    const h = handler({ initiated_effect_id: EFFECT });
    const { service } = build({ handlers: [h], profileOps: [] });
    await expect(
      service.intake(dto({ reconcile_effect_id: EFFECT }), caller()),
    ).resolves.toMatchObject({
      outcome: 'RECONCILED',
      effect_id: EFFECT,
    });
    expect(h.apply).not.toHaveBeenCalled();
    expect(h.reconcile).toHaveBeenCalledWith(
      expect.objectContaining({ tenant_id: TENANT, school_id: SCHOOL }),
      expect.anything(),
      EFFECT,
    );
  });

  it('BP-BLUEPRINT-0386-R01-AC-001 reconciliation only for the original effect_id and only with a reconciliation entry', async () => {
    const h = handler({ initiated_effect_id: EFFECT });
    const { service } = build({ handlers: [h] });
    expect(
      await codeOf(
        service.intake(dto({ reconcile_effect_id: INTENT }), caller()),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    const noRecon = handler(
      { initiated_effect_id: EFFECT, entitlement_valid: false },
      false,
    );
    const other = build({ handlers: [noRecon] });
    expect(await codeOf(other.service.intake(dto(), caller()))).toBe(
      ErrorCode.OPERATION_NOT_PERMITTED,
    );
    expect(noRecon.apply).not.toHaveBeenCalled();
    expect(h.apply).not.toHaveBeenCalled();
  });

  it('FR-009 a reconciliation claim with nothing initiated is 404 and starts no effect', async () => {
    const h = handler();
    const { service } = build({ handlers: [h] });
    expect(
      await codeOf(
        service.intake(dto({ reconcile_effect_id: EFFECT }), caller()),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(h.apply).not.toHaveBeenCalled();
  });

  it('FR-009 typedEffectVerdict: an initiated effect never yields PROCEED, even when every fact is valid', () => {
    const h = handler();
    const facts = {
      entitlement_valid: true,
      relationship_valid: true,
      profile_valid: true,
      provider_gate_open: true,
      effect_initiated: true,
    };
    expect(typedEffectVerdict(h, facts, EFFECT)).toEqual({
      decision: 'RECONCILE_EXISTING',
      effect_id: EFFECT,
      failed: [],
    });
    expect(
      typedEffectVerdict(h, { ...facts, effect_initiated: false }, null),
    ).toEqual({ decision: 'PROCEED' });
    const recon = {
      ...h,
      reconciliation_entry: { ...RECON_ENTRY, effect_time_revalidation: [] },
    };
    expect(
      typedEffectVerdict(recon, { ...facts, relationship_valid: false }, EFFECT)
        .decision,
    ).toBe('DENY_BEFORE_EFFECT');
  });
});
