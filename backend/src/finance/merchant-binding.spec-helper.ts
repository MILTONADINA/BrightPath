import { merchantBindingDigest } from '../organization/organization-merchant-binding.helper';
import {
  SCHOOL_FEE_PROVIDER_OPERATIONS,
  type SchoolFeeGateway,
} from './merchant-initiation-binding.guard';

/**
 * Test-only fixture for FR-014 (BP-BLUEPRINT-0501-MERCHANT-CONFIGURE-001):
 * a payment-service unit test that expects an initiation to proceed must
 * stand up exactly one verified, active, in-window merchant binding for the
 * invoice's school leaf. The mocks honour the resolver's predicates (tenant,
 * leaf, provider operation, environment, binding id), so a wrong leaf,
 * environment or operation still denies, as it does in production.
 */
export interface VerifiedMerchantSpec {
  gateway: SchoolFeeGateway;
  environment: 'sandbox' | 'production';
  accountRef: string;
  id?: string;
}

export function verifiedMerchantBindings(opts: {
  tenantId: string;
  organizationId: string;
  bindings: VerifiedMerchantSpec[];
}) {
  const rows = opts.bindings.map((b, i) => {
    const identity = {
      binding_id:
        b.id ??
        `00000000-0000-4000-8000-00000000b${String(i).padStart(3, '0')}`,
      organization_id: opts.organizationId,
      provider_operation_id: SCHOOL_FEE_PROVIDER_OPERATIONS[b.gateway],
      environment: b.environment,
      merchant_owner_ref: `owner-ref-${b.gateway}`,
      merchant_account_ref: b.accountRef,
    };
    return {
      id: identity.binding_id,
      tenant_id: opts.tenantId,
      organization_id: identity.organization_id,
      provider_operation_id: identity.provider_operation_id,
      environment: identity.environment,
      merchant_owner_ref: identity.merchant_owner_ref,
      merchant_account_ref: identity.merchant_account_ref,
      state: 'active',
      binding_digest: merchantBindingDigest(identity),
      proposed_by: 'maker',
      approved_by: 'checker',
      effective_from: new Date('2020-01-01T00:00:00Z'),
      effective_to: null,
      revoked_at: null,
      intent_id: `intent-${i}`,
      approval_intent_id: `approval-${i}`,
      revocation_intent_id: null,
      created_at: new Date('2020-01-01T00:00:00Z'),
    };
  });
  const project = ({ tenant_id: _t, ...row }: (typeof rows)[number]) => row;
  return {
    organizations: {
      findFirst: jest.fn(
        ({ where }: { where: { id: string; tenant_id: string } }) =>
          Promise.resolve(
            where.id === opts.organizationId &&
              where.tenant_id === opts.tenantId
              ? { id: where.id }
              : null,
          ),
      ),
    },
    merchant_bindings: {
      findMany: jest.fn(({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(
          rows
            .filter(
              (r) =>
                r.tenant_id === where.tenant_id &&
                r.organization_id === where.organization_id &&
                r.provider_operation_id === where.provider_operation_id &&
                r.environment === where.environment,
            )
            .map((r) => ({
              id: r.id,
              merchant_account_ref: r.merchant_account_ref,
            })),
        ),
      ),
      findFirst: jest.fn(({ where }: { where: Record<string, unknown> }) => {
        const row = rows.find(
          (r) =>
            r.id === where.id &&
            r.tenant_id === where.tenant_id &&
            r.organization_id === where.organization_id,
        );
        return Promise.resolve(row ? project(row) : null);
      }),
    },
  };
}
