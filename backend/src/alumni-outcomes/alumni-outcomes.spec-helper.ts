import type { OutcomeRunner } from './alumni-outcome-act.helper';
import type { MetricDefinitionInput } from './alumni-metric-definition.helper';

/** A definition binding every FR-001 element (test fixture). */
export const COMPLETE_DEFINITION: MetricDefinitionInput = {
  event_inventory_ref: 'INV-1',
  purpose: 'school leadership review',
  legal_basis_ref: 'LB-08/legitimate-interest',
  population: 'graduates 2020-2024',
  denominator_rule: 'all cohort members',
  nonresponse_rule: 'reported separately',
  window: '2025-01..2025-12',
  retention: '5y then delete',
  min_cohort: 10,
  access_rule: 'leadership only',
  correction_route: 'registrar correction',
  kill_switch_owner_ref: 'owner:registrar',
};

export const CTX = { tenantId: 't-1', organizationId: 'o-1', actorId: 'u-1' };

/** Runs the write directly; the stored-holder suite proves the real runner. */
export const directRun: OutcomeRunner = async (_tx, write) =>
  (await write()).value;
