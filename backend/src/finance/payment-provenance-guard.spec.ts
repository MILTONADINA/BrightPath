import { ConflictException } from '@nestjs/common';
import { assertPaymentProvenanceUpdate } from './payment-provenance-guard';

describe('assertPaymentProvenanceUpdate', () => {
  it('allows a no-op and a first reference on an unbound manual row', () => {
    expect(() =>
      assertPaymentProvenanceUpdate({
        existingMethod: 'cash',
        existingReference: null,
      }),
    ).not.toThrow();
    expect(() =>
      assertPaymentProvenanceUpdate({
        existingMethod: 'cash',
        existingReference: null,
        requestedReference: 'MANUAL-1',
      }),
    ).not.toThrow();
  });

  it.each([
    ['provider method', { requestedMethod: 'cash' }],
    ['remote reference', { requestedReference: 'pi-other' }],
  ])('rejects changing %s on a provider-bound row', (_label, requested) => {
    expect(() =>
      assertPaymentProvenanceUpdate({
        existingMethod: 'stripe',
        existingReference: 'pi-original',
        ...requested,
      }),
    ).toThrow(ConflictException);
  });

  it('rejects introducing a provider method through a manual correction', () => {
    expect(() =>
      assertPaymentProvenanceUpdate({
        existingMethod: 'cash',
        existingReference: null,
        requestedMethod: 'stripe',
        requestedReference: 'pi-forged',
      }),
    ).toThrow(/immutable/);
  });
});
