import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { RECOGNITION_AUDIENCE } from './recognition-definition.helper';
import { RecognitionDefinitionsController } from './recognition-definitions.controller';
import { RecognitionDefinitionsService } from './recognition-definitions.service';

/** INV-CONTRACT-023: definition creation publishes what the service returns. */
const SCOPE = {
  tenantId: '10000000-0000-4000-8000-000000000001',
  organizationId: '70000000-0000-4000-8000-000000000001',
};
const AUTHOR = '40000000-0000-4000-8000-000000000001';

describe('INV-CONTRACT-023 recognition definition response matches its published DTO', () => {
  it('creates an unapproved definition with and without an end date', async () => {
    const store = {
      insertDefinition: jest.fn(async () => undefined),
      findDefinition: jest.fn(),
      approveDefinition: jest.fn(),
    };
    const service = new RecognitionDefinitionsService(store);
    const input = {
      code: 'READING_TASKS',
      criteria: { tasks: 3 },
      criteriaKind: 'completion',
      audience: RECOGNITION_AUDIENCE,
      altText: 'Completed three reading tasks on time',
      correctionRule: 'append_version',
      consentRef: 'consent-1',
      effectiveFrom: new Date('2026-11-01T00:00:00Z'),
    };
    const open = await service.createDefinition(SCOPE, AUTHOR, {
      ...input,
      effectiveTo: null,
    });
    const bounded = await service.createDefinition(SCOPE, AUTHOR, {
      ...input,
      code: 'READING_TASKS_TERM',
      effectiveTo: new Date('2026-12-31T00:00:00Z'),
    });
    expect(store.insertDefinition).toHaveBeenCalledTimes(2);
    const mismatches = [open, bounded].flatMap((body) =>
      routeResponseMismatches(
        RecognitionDefinitionsController,
        'createDefinition',
        body,
      ),
    );
    expect(mismatches).toEqual([]);
  });
});
