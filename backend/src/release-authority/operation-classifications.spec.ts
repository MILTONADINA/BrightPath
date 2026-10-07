import { operationCatalogue } from './operation-catalogue';
import {
  OPERATION_CLASSIFICATIONS,
  type OperationClassification,
  classificationFor,
  classificationProblems,
} from './operation-classifications';

/** INV-AUTHZ-032 / owner decision D6: reviewed metadata for enabled rows only. */
describe('operation classifications (INV-AUTHZ-032)', () => {
  const catalogue = operationCatalogue();
  const id = 'http.HealthController.getDatabaseHealth';
  const valid: OperationClassification = {
    scope: 'TENANT',
    requirements: ['BP-RELEASE-AC-001'],
    acceptance: ['BP-CAPABILITY-AC-001'],
    dataClass: 'TENANT_OPERATIONAL',
    dependencies: ['http.HealthController.getDatabaseConnectivity'],
    reviewReceipt: 'receipt:lb06-0001',
  };

  it('validates the committed registry, which classifies nothing yet', () => {
    expect(
      classificationProblems(OPERATION_CLASSIFICATIONS, catalogue),
    ).toEqual([]);
    expect(Object.keys(OPERATION_CLASSIFICATIONS)).toEqual([]);
  });

  it('accepts a well-formed reviewed classification and looks it up exactly', () => {
    expect(classificationProblems({ [id]: valid }, catalogue)).toEqual([]);
    expect(classificationFor({ [id]: valid }, id)).toBe(valid);
    expect(classificationFor({ [id]: valid }, 'constructor')).toBeUndefined();
  });

  it.each([
    ['an orphan key', { 'http.Ghost.handler': valid }],
    ['an unknown scope', { [id]: { ...valid, scope: 'GLOBAL' as never } }],
    ['no requirements', { [id]: { ...valid, requirements: [] } }],
    [
      'a malformed requirement',
      { [id]: { ...valid, requirements: ['req-1'] } },
    ],
    [
      'repeated acceptance',
      { [id]: { ...valid, acceptance: ['BP-A-1', 'BP-A-1'] } },
    ],
    ['a malformed data class', { [id]: { ...valid, dataClass: 'any' } }],
    ['a self dependency', { [id]: { ...valid, dependencies: [id] } }],
    [
      'an uncatalogued dependency',
      { [id]: { ...valid, dependencies: ['http.Ghost.x'] } },
    ],
    [
      'a repeated dependency',
      {
        [id]: {
          ...valid,
          dependencies: [valid.dependencies[0], valid.dependencies[0]],
        },
      },
    ],
    ['an empty receipt', { [id]: { ...valid, reviewReceipt: 'x' } }],
  ])('rejects %s', (_label, classifications) => {
    expect(
      classificationProblems(classifications, catalogue).length,
    ).toBeGreaterThan(0);
  });
});
