import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import type { ProviderOperationDecision } from '../common/graph-provider-custody-policy-helper';
import {
  ProviderCustodyBindingChangeDto,
  ProviderCustodyIntegrationUpdateDto,
  bindingChangeOf,
  capabilityState,
  enableDenial,
} from './integrations-capability-status.helper';

const NOW = new Date('2026-11-10T12:00:00Z');

function decision(
  over: Partial<ProviderOperationDecision> = {},
): ProviderOperationDecision {
  return {
    id: 'd1',
    catalogue_operation_id: 'finance.collection.mobile_money',
    provider: 'mpesa',
    product_version: 'daraja-v1',
    country: 'KE',
    currency: 'KES',
    account_ref: 'acct-1',
    signing_key_ref: null,
    environment: 'sandbox',
    status: 'SANDBOX_VERIFIED',
    valid_from: new Date('2026-01-01T00:00:00Z'),
    valid_to: null,
    evidence: [
      {
        kind: 'account_contract',
        digest: 'd1',
        environment: 'sandbox',
        valid_to: null,
        revoked: false,
      },
    ],
    required_evidence: ['account_contract'],
    admitted_purposes: ['fees'],
    ...over,
  };
}

describe('integrations capability status gaps', () => {
  it('projects a decision with no account contract as CANDIDATE', () => {
    expect(
      capabilityState(decision({ evidence: [] }), NOW),
    ).toBe('CANDIDATE');
  });

  it('allows enabling a sandbox non-SMS provider', () => {
    expect(enableDenial([decision()], 'mpesa', undefined, NOW)).toBeNull();
  });

  it('copies currency, signing key and product version into a binding change', () => {
    expect(
      bindingChangeOf('mpesa', {
        currency: 'KES',
        signing_key_ref: 'key-ref-1',
        product_version: 'daraja-v2',
      }),
    ).toEqual({
      provider: 'mpesa',
      currency: 'KES',
      signing_key_ref: 'key-ref-1',
      product_version: 'daraja-v2',
    });
  });

  it('resolves the nested binding-change DTO type thunks', () => {
    const meta = Reflect.getMetadata(
      'swagger/apiModelProperties',
      ProviderCustodyIntegrationUpdateDto.prototype,
      'binding_change',
    ) as { type?: () => unknown };
    expect(meta.type?.()).toBe(ProviderCustodyBindingChangeDto);
    const inst = plainToInstance(ProviderCustodyIntegrationUpdateDto, {
      binding_change: { currency: 'KES', account_ref: 'acct-1' },
    });
    expect(inst.binding_change).toBeInstanceOf(ProviderCustodyBindingChangeDto);
    expect(inst.binding_change?.currency).toBe('KES');
    expect(inst.binding_change?.account_ref).toBe('acct-1');
  });
});
