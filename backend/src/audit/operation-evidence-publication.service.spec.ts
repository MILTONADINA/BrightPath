import { OperationEvidencePublicationService } from './operation-evidence-publication.service';
import { evaluateCompletionChain } from './api-provider-observability.helper';

describe('J140 operation evidence publication remains unavailable', () => {
  it('refuses with a stable non-success code instead of offering tenant CRUD', () => {
    const service = new OperationEvidencePublicationService();
    expect(() => service.record()).toThrow(
      expect.objectContaining({
        response: {
          code: 'OPERATION_EVIDENCE_PUBLICATION_NOT_AVAILABLE',
          available: false,
        },
        status: 503,
      }),
    );
  });

  it('does not turn an absent producer or an incomplete chain into completion', () => {
    expect(evaluateCompletionChain('operation-1', [], null)).toMatchObject({
      acceptance: 'incomplete',
      completion: 'incomplete',
      reasons: expect.arrayContaining([
        'artifact_binding_missing',
        'chain_missing:recovery',
      ]),
    });
  });
});
