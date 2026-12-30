/**
 * US-49.1 / BP-BLUEPRINT-0726-AC-001: an alumni dashboard enabled without an
 * inventory, denominator or nonresponse rule collects nothing and labels
 * nothing complete; a correction withdraws the unsupported claim.
 */
import {
  collectionAllowed,
  missingDefinitionElements,
  projectMetricRead,
} from './alumni-metric-definition.helper';
import { COMPLETE_DEFINITION } from './alumni-outcomes.spec-helper';

describe('US-49.1 no metric without its basis', () => {
  const value = {
    numerator: '10',
    denominator: '40',
    nonresponse_count: null,
    cohort_size: 40,
    source_evidence_ref: null,
    nonresponse_evidence_ref: null,
  };

  it('dashboard with no inventory/denominator/nonresponse rule: nothing collected or complete', () => {
    const def = {
      ...COMPLETE_DEFINITION,
      event_inventory_ref: null,
      denominator_rule: null,
      nonresponse_rule: null,
      state: 'ACTIVE' as const,
      kill_switch_engaged: false,
    };
    expect(missingDefinitionElements(def)).toEqual([
      'event_inventory_ref',
      'denominator_rule',
      'nonresponse_rule',
    ]);
    expect(collectionAllowed(def)).toBe(false);
    expect(projectMetricRead(def, value)).toMatchObject({
      completeness: 'NOT_MEASURED',
      numerator: null,
    });
  });

  it('a measure missing source or nonresponse evidence is never COMPLETE', () => {
    const def = {
      ...COMPLETE_DEFINITION,
      state: 'ACTIVE' as const,
      kill_switch_engaged: false,
    };
    expect(projectMetricRead(def, value).completeness).toBe('INCOMPLETE');
  });

  it('after correction the withdrawn claim reads NOT_MEASURED', () => {
    const def = {
      ...COMPLETE_DEFINITION,
      state: 'WITHDRAWN' as const,
      kill_switch_engaged: false,
    };
    expect(
      projectMetricRead(def, {
        ...value,
        nonresponse_count: 3,
        source_evidence_ref: 's',
        nonresponse_evidence_ref: 'n',
      }).completeness,
    ).toBe('NOT_MEASURED');
  });
});
