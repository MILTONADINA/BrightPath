import { useAuth } from '@/contexts/AuthContext';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { type AlumniOutcomesError, type MetricDefinitionElement } from '@/lib/api/alumni-outcomes';
import type { OutcomeScope, OutcomeViewState } from './OutcomeStates';

export function useOutcomeScope(): OutcomeScope {
  const auth = useAuth();
  const isOnline = useOnlineStatus();
  const orgId = auth.getCurrentOrganizationId?.() ?? null;
  // No role label decides what is offered: the server admits a stored grant or refuses.
  const isAdmin = true;
  return { orgId, isAdmin, isOnline };
}

/** Plain-language names for each definition element (FR-001). */
export const ELEMENT_LABELS: Record<MetricDefinitionElement, string> = {
  event_inventory_ref: 'approved event and source inventory',
  purpose: 'purpose',
  legal_basis_ref: 'legal basis',
  population: 'subject population',
  denominator_rule: 'denominator rule',
  nonresponse_rule: 'nonresponse rule',
  window: 'effective window',
  retention: 'retention and deletion',
  min_cohort: 'minimum cohort (at least 10)',
  access_rule: 'access rule',
  correction_route: 'correction route',
  kill_switch_owner_ref: 'kill switch owner',
};

export function nameElements(elements: readonly MetricDefinitionElement[]): string {
  return elements.map((e) => ELEMENT_LABELS[e] ?? e).join(', ');
}

export function stateForError(error: AlumniOutcomesError): OutcomeViewState {
  if (error.kind === 'OFFLINE') return 'offline';
  if (error.kind === 'DENIED') return 'denied';
  if (error.kind === 'DISABLED') return 'disabled';
  return 'error';
}

export function formatAsOf(value: string | null | undefined): string {
  if (!value) return 'As of: not reported';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? 'As of: not reported' : `As of ${d.toLocaleDateString()}`;
}

export function formatDay(value: string | null | undefined): string {
  if (!value) return 'not reported';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? 'not reported' : d.toLocaleDateString();
}
