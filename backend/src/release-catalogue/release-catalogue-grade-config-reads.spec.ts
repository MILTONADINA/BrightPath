import { GpaRuleController } from '../grades/gpa-rule.controller';
import { GradingScaleVersionController } from '../grades/grading-scale-version.controller';
import { validateCatalogueEntry } from '../common/release-operation-catalogue.helper';
import { handlerBindings } from './release-catalogue-binding.helper';
import {
  buildGateIndex,
  decideCatalogueGate,
} from './release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';

/**
 * Feature 90 FR-029-AC-001: the two current-configuration reads are catalogued
 * under their own pending ids and refused until their own operation id is
 * admitted.
 */
const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);

it.each([
  [
    'grading.scale_version.current.read',
    'GET /api/v1/grades/scale-versions/current',
    'BP-GRADING-SCALE-CURRENT-READ-001',
    GradingScaleVersionController,
    GradingScaleVersionController.prototype.currentVersion,
  ],
  [
    'grading.gpa_rule.current.read',
    'GET /api/v1/grades/gpa-rules/current',
    'BP-GPA-RULE-CURRENT-READ-001',
    GpaRuleController,
    GpaRuleController.prototype.currentRule,
  ],
])(
  'FR-029-AC-001 %s is catalogued and refused until its own id is admitted',
  (id, binding, requirement, controller, handler) => {
    const entry = index.get(binding);
    expect(entry?.catalogue_operation_id).toBe(id);
    expect(id.split('.').length).toBeGreaterThanOrEqual(3);
    expect(entry!.requirement_id).toBe(requirement);
    expect(entry!.effect_class).toBe('NONE');
    expect(entry!.boot_rule).toBeUndefined();
    expect(validateCatalogueEntry(entry!)).toEqual([]);
    expect(handlerBindings(controller, handler)).toEqual([binding]);
    const verdict = (admitted: ReadonlySet<string> | null) =>
      decideCatalogueGate({ binding, index, admitted });
    expect(verdict(null).allow).toBe(false);
    expect(verdict(new Set()).allow).toBe(false);
    expect(verdict(new Set([id])).allow).toBe(true);
  },
);
