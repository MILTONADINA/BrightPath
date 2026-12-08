/** SEC-028 / BP-ERROR-CONTRACT-001: BFF route dependency error sweep. */
import { registryEntryFor } from '../common/errors/error-contract.registry';
import { errorContractFields } from '../common/filters/error-envelope.helper';
import {
  bffErrorSources,
  referencedErrorCodes,
} from './bff-error-reachability.spec-helper';

describe('SEC-028 BFF reachable domain errors', () => {
  it('every domain code in the BFF route/global-policy import closure is registered', () => {
    const sources = bffErrorSources();
    const codes = referencedErrorCodes(sources);
    expect(sources.size).toBeGreaterThan(50);
    expect(codes.size).toBeGreaterThan(20);
    const unresolved = [...codes].filter(([code]) => {
      const entry = registryEntryFor(code);
      return (
        errorContractFields(code, entry?.status ?? 500, 'sweep-request-id')
          .message_key === 'error.unregistered'
      );
    });
    expect(unresolved).toEqual([]);
  });
});
