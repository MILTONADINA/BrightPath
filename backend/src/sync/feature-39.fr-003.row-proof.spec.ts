import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { boundIdempotencyKey } from '../common/graph-typed-offline-policy-helper';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import type { TypedOfflineOperationIntakeDto } from './dto/typed-operation.dto';
import {
  TypedHandlerFacts,
  TypedOperationHandler,
  TypedOperationRegistry,
} from './typed-operation-intake.helper';
import {
  TypedIntakeCaller,
  TypedOperationIntakeService,
} from './typed-operation-intake.service';

// Isolated test identities only; no real tenant, school or key material.
const TENANT = '0b6f5d1e-7a3c-4f2b-9c1d-2e3f4a5b6c7d';
const SCHOOL = '1c7a6e2f-8b4d-4a3c-8d2e-3f4a5b6c7d8e';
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

const REQ = 'BP-BLUEPRINT-0017-001';

describe('feature 39 typed operation record row', () => {
  it(`${REQ} FR-003: only allowlisted typed records with a bound idempotency key are accepted; generic tables and arbitrary payloads are refused`, async () => {
    // Empty allowlist: every typed id is the byte-identical disabled denial.
    const empty = build();
    expect(await codeOf(empty.service.intake(dto(), caller()))).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
    expect(empty.prisma.organizations.findFirst).not.toHaveBeenCalled();

    // Generic table/url/method markers and arbitrary keys are refused.
    const { service } = build({ handlers: [handler()] });
    for (const key of ['table', 'url', 'headers', 'method']) {
      expect(
        await codeOf(
          service.intake(
            dto({
              payload: { invoice_id: 'x', amount: '1', [key]: 'students' },
            }),
            caller(),
          ),
        ),
      ).toBe(ErrorCode.VALIDATION_FIELD_INVALID);
    }
    expect(
      await codeOf(
        service.intake(
          dto({ payload: { invoice_id: 'x', amount: '1', extra: 1 } }),
          caller(),
        ),
      ),
    ).toBe(ErrorCode.VALIDATION_FIELD_INVALID);
    // The key is bound to operation and intent.
    expect(
      await codeOf(
        service.intake(dto(), caller({ idempotency_header: 'random-key' })),
      ),
    ).toBe(ErrorCode.VALIDATION_FIELD_INVALID);
    expect(
      await codeOf(service.intake(dto({ idempotency_key: 'other' }), caller())),
    ).toBe(ErrorCode.VALIDATION_FIELD_INVALID);
    expect(boundIdempotencyKey(OP, INTENT)).toBe(
      boundIdempotencyKey(OP, INTENT),
    );
    expect(boundIdempotencyKey(OP, INTENT)).not.toBe(
      boundIdempotencyKey(RECON_OP, INTENT),
    );

    // A registered, admitted operation applies once under tenant and school scope.
    const h = handler();
    const ok = build({ handlers: [h] });
    await expect(ok.service.intake(dto(), caller())).resolves.toMatchObject({
      intent_id: INTENT,
      catalogue_operation_id: OP,
      outcome: 'APPLIED',
    });
    expect(h.apply).toHaveBeenCalledTimes(1);
    expect(h.apply.mock.calls[0][0]).toMatchObject({
      tenant_id: TENANT,
      school_id: SCHOOL,
    });
    expect(ok.prisma.organizations.findFirst).toHaveBeenCalledWith({
      where: { id: SCHOOL, tenant_id: TENANT },
      select: { id: true },
    });
  });
});
