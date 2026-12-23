import { ApproverNominationsController } from '../approver-grants/approver-nominations.controller';
import {
  DURABLE_MUTATION_KEY,
  type DurableMutationContract,
} from '../common/durable-process/durable-mutation.decorator';
import { validateCatalogueEntry } from '../common/release-operation-catalogue.helper';
import { APPROVER_NOMINATION_ENTRIES } from './fragments/approver-nominations.entries';
import { handlerBindings } from './release-catalogue-binding.helper';
import {
  buildGateIndex,
  decideCatalogueGate,
  type CatalogueGateVerdict,
} from './release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';

/**
 * Feature 30 FR-030: the naming routes claim no release admission. Each is
 * classed in the operation catalogue and stays disabled until the active
 * manifest admits its own operation id.
 */

const routes = ApproverNominationsController.prototype;
const OPERATIONS = [
  {
    id: 'access.named_approver.read',
    handler: routes.list,
    requirement: 'BP-GRANT-ISSUE-001',
    effect: 'NONE',
  },
  {
    id: 'access.named_approver.issue',
    handler: routes.name,
    requirement: 'BP-GRANT-ISSUE-001',
    effect: 'ZERO_OR_ONE',
  },
  {
    id: 'access.named_approver.withdraw',
    handler: routes.withdraw,
    requirement: 'BP-GRANT-REVOKE-001',
    effect: 'ZERO_OR_ONE',
  },
] as const;

const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);

function gate(
  binding: string,
  admitted: ReadonlySet<string> | null,
): CatalogueGateVerdict {
  return decideCatalogueGate({ binding, index, admitted });
}

const bindingOf = (handler: (typeof OPERATIONS)[number]['handler']) =>
  handlerBindings(ApproverNominationsController, handler)[0];

it('the fragment and its literal copy hold the same entries', () => {
  const ids: readonly string[] = OPERATIONS.map((operation) => operation.id);
  expect(
    APPROVER_NOMINATION_ENTRIES.map((e) => e.catalogue_operation_id),
  ).toEqual(ids);
  expect(
    RELEASE_CATALOGUE_ENTRIES.filter((e) =>
      ids.includes(e.catalogue_operation_id),
    ),
  ).toEqual(APPROVER_NOMINATION_ENTRIES);
});

it.each(OPERATIONS)(
  '$id is a complete school-scoped entry for its controller route',
  ({ id, handler, requirement, effect }) => {
    const bindings = handlerBindings(ApproverNominationsController, handler);
    expect(bindings).toHaveLength(1);
    const entry = index.get(bindings[0]);
    expect(entry?.catalogue_operation_id).toBe(id);
    expect(entry!.requirement_id).toBe(requirement);
    expect(entry!.operation_class).toBe('BUSINESS_HTTP');
    expect(entry!.scope_kind).toBe('TENANT_SCHOOL');
    expect(entry!.effect_class).toBe(effect);
    expect(entry!.idempotency).toBe(effect === 'NONE' ? 'NONE' : 'INTENT_ID');
    expect(entry!.boot_rule).toBeUndefined();
    expect(validateCatalogueEntry(entry!)).toEqual([]);
    const contract = Reflect.getMetadata(DURABLE_MUTATION_KEY, handler) as
      DurableMutationContract | undefined;
    expect(contract?.catalogueOperationId).toBe(
      effect === 'NONE' ? undefined : id,
    );
  },
);

it.each(OPERATIONS)(
  '$id is never served without its own manifest admission',
  ({ id, handler }) => {
    const binding = bindingOf(handler);
    for (const admitted of [
      new Set<string>(),
      new Set(['access.role_grant.issue', 'access.role_grant.revoke']),
    ])
      expect(gate(binding, admitted)).toMatchObject({
        allow: false,
        reason: 'NOT_ADMITTED',
      });
    expect(gate(binding, null)).toMatchObject({
      allow: false,
      reason: 'AUTHORITY_UNAVAILABLE',
    });
    expect(gate(binding, new Set([id]))).toEqual({
      allow: true,
      catalogue_operation_id: id,
      operation_class: 'BUSINESS_HTTP',
      via: 'MANIFEST',
    });
  },
);
