// Produced by build.mjs's Vite define, before any observer response is received.
declare const __BRIGHTPATH_RENDERER_INPUT__: string;
export const loadedRendererInput = __BRIGHTPATH_RENDERER_INPUT__;

export type Node = { id: string; label: string; kind: string; authority: string;
  priority: number; gaps: string[]; requires: string[]; package: string | null };
export type Graph = { nodes: Node[]; edges: { from: string; to: string; type: string }[];
  total_nodes: number; total_edges: number; source_availability_is_not_completion?: boolean };
export type Item = Record<string, unknown>;
export type History = { items: Item[]; total: number; omitted: number; ordering?: string };
export type Overview = { ownership: Item | null; checks: Item[]; attempts: History;
  scopes: History; reviews: History; findings: History };
export type Authority = { primary: Item; bootstrap: Item; completion: Item[];
  completion_observation: 'OBSERVED' | 'NOT_OBSERVED';
  orchestration?: { orchestrator: Item; lanes: Item[]; concurrency: Item; assignment: Item; truth: string };
  sweeps: { authority_evidence: Item[]; blockers: string[]; note: string } };
export type Activity = { validation: 'NOT_REVALIDATED'; ownership: Item | null; attempts: Item[] };
export type Observation<T> = { value: { data: T; observed_at: string; binding?: string; graph_sha256?: string } | null;
  state: string; error: string | null; refreshing: boolean; stale_after_ms: number;
  schedule?: string; next_eligible_at?: string; last_collection_ms?: number | null };
export type State = { read_only: true; renderer?: { state: string; server_state?: string;
  server_artifact_sha256?: string; input_sha256?: string; source_sha256?: string; checked_at?: string };
  collection?: { expensive_active: string | null; expensive_duty_fraction: number;
    initial_round_remaining: number; blocked: string | null; cooldown_remaining_ms: number };
  views: { activity: Observation<Activity>; graph: Observation<Graph>;
  overview: Observation<Overview>; authority: Observation<Authority> } };

export function label(value: unknown, fallback = 'Unknown'): string {
  return typeof value === 'string' ? value : typeof value === 'number' ? String(value) : fallback;
}
export function pretty(value: unknown): string { return label(value).replaceAll('_', ' ').toLowerCase(); }
export function time(value: string | null | undefined): string {
  return value && Number.isFinite(Date.parse(value)) ? new Date(value).toLocaleTimeString() : 'not observed yet';
}
export function duration(value: unknown): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 'Unknown';
  const seconds = Math.max(0, Math.floor(value));
  return seconds >= 60 ? `${Math.floor(seconds / 60)}m ${seconds % 60}s` : `${seconds}s`;
}
export function observationState<T>(view: Observation<T> | undefined, currentBinding?: string): string {
  if (!view) return 'starting';
  if (view.error) return 'unavailable';
  if (!view.value) return 'starting';
  if (currentBinding && view.value.binding !== currentBinding) return 'stale — source changed';
  if (Date.now() - Date.parse(view.value.observed_at) > view.stale_after_ms) return 'stale';
  return view.state;
}

const wireRelations = ['derived_from', 'implements', 'observes', 'recovers', 'requires', 'verifies'];
export function decodeGraph(value: unknown): Graph {
  if (!value || typeof value !== 'object') throw new Error('Invalid graph response');
  const data = value as Record<string, unknown>;
  if (data.schema_version === undefined) {
    // Retained v1 observations and an older current collector keep their exact
    // existing shape; a present unknown version never falls back to v1.
    if (!Array.isArray(data.nodes) || !Array.isArray(data.edges)
      || data.nodes.some(node => !node || !Array.isArray(node.requires))) throw new Error('Invalid legacy graph response');
    return value as Graph;
  }
  if (data.schema_version !== 2 || data.kind !== 'GRAPH_INDEXED_EDGES_V2'
    || Object.keys(data).sort().join(',') !== ['schema_version', 'kind', 'nodes', 'edges', 'edge_types',
      'total_nodes', 'total_edges', 'source_availability_is_not_completion'].sort().join(',')
    || data.source_availability_is_not_completion !== true
    || JSON.stringify(data.edge_types) !== JSON.stringify(wireRelations)
    || !Array.isArray(data.nodes) || !Array.isArray(data.edges)
    || data.total_nodes !== data.nodes.length || data.total_edges !== data.edges.length) {
    throw new Error('Invalid indexed graph response');
  }
  const ids = new Set<string>();
  const nodes: Node[] = data.nodes.map(node => {
    if (!node || typeof node !== 'object' || typeof node.id !== 'string' || !node.id || ids.has(node.id)
      || !Array.isArray(node.requires) || node.requires.some((id: unknown) => typeof id !== 'string')
      || Object.keys(node).sort().join(',') !==
        ['id', 'label', 'kind', 'authority', 'priority', 'gaps', 'package', 'requires'].sort().join(',')
      || typeof node.label !== 'string' || typeof node.kind !== 'string' || typeof node.authority !== 'string'
      || !Number.isInteger(node.priority) || !Array.isArray(node.gaps) || node.gaps.some((gap: unknown) => typeof gap !== 'string')
      || node.package !== null && typeof node.package !== 'string') throw new Error('Invalid indexed graph node');
    ids.add(node.id);
    return { ...node };
  });
  const seen = new Set<string>();
  const edges = data.edges.map(item => {
    if (!Array.isArray(item) || item.length !== 3 || item.some(index => !Number.isInteger(index) || index < 0)
      || item[0] >= nodes.length || item[1] >= nodes.length || item[2] >= wireRelations.length) {
      throw new Error('Invalid indexed graph edge');
    }
    const key = item.join(',');
    if (seen.has(key)) throw new Error('Duplicate indexed graph edge');
    seen.add(key);
    const edge = { from: nodes[item[0]].id, to: nodes[item[1]].id, type: wireRelations[item[2]] };
    return edge;
  });
  return { nodes, edges, total_nodes: nodes.length, total_edges: edges.length, source_availability_is_not_completion: true };
}
