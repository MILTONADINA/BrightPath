/**
 * Feature 26 FR-017 (BP-IDENTIFIER-CONTRACT-001).
 *
 * Each catalogue node declares its effect cardinality. For one accepted
 * intent every retry returns or reconciles the same server-issued effect set
 * and never adds an undeclared node.
 */

export type EffectCardinality =
  | { kind: 'NONE' }
  | { kind: 'ZERO_OR_ONE'; node: string }
  | { kind: 'BOUNDED_GRAPH'; nodes: readonly string[]; maxPerNode: number };

export interface IssuedEffect {
  effectId: string;
  node: string;
}

export type EffectSetVerdict =
  | { ok: true; effects: IssuedEffect[] }
  | {
      ok: false;
      reason:
        | 'EFFECT_NOT_DECLARED'
        | 'NODE_NOT_DECLARED'
        | 'CARDINALITY_EXCEEDED'
        | 'EFFECT_ID_REUSED';
    };

export function declaredLimit(
  declaration: EffectCardinality,
  node: string,
): number {
  switch (declaration.kind) {
    case 'NONE':
      return 0;
    case 'ZERO_OR_ONE':
      return declaration.node === node ? 1 : 0;
    case 'BOUNDED_GRAPH':
      return declaration.nodes.includes(node) ? declaration.maxPerNode : 0;
  }
}

/**
 * Validate that issuing `proposed` on top of the effects already recorded for
 * the intent stays within the declaration. Existing effects are returned
 * unchanged first, so a retry reproduces the same set.
 */
export function admitEffects(
  declaration: EffectCardinality,
  existing: readonly IssuedEffect[],
  proposed: readonly IssuedEffect[],
): EffectSetVerdict {
  if (declaration.kind === 'NONE' && proposed.length > 0) {
    return { ok: false, reason: 'EFFECT_NOT_DECLARED' };
  }
  const ids = new Set(existing.map((e) => e.effectId));
  const counts = new Map<string, number>();
  for (const e of existing) counts.set(e.node, (counts.get(e.node) ?? 0) + 1);
  for (const e of proposed) {
    const limit = declaredLimit(declaration, e.node);
    if (limit === 0) return { ok: false, reason: 'NODE_NOT_DECLARED' };
    if (ids.has(e.effectId)) return { ok: false, reason: 'EFFECT_ID_REUSED' };
    const next = (counts.get(e.node) ?? 0) + 1;
    if (next > limit) return { ok: false, reason: 'CARDINALITY_EXCEEDED' };
    counts.set(e.node, next);
    ids.add(e.effectId);
  }
  return { ok: true, effects: [...existing, ...proposed] };
}

/**
 * On a retry of an accepted intent the server returns the recorded set and
 * issues nothing new for nodes that already have their declared effects.
 */
export function effectsToIssueOnRetry(
  declaration: EffectCardinality,
  existing: readonly IssuedEffect[],
  wanted: readonly string[],
): string[] {
  const counts = new Map<string, number>();
  for (const e of existing) counts.set(e.node, (counts.get(e.node) ?? 0) + 1);
  const out: string[] = [];
  for (const node of wanted) {
    const have = counts.get(node) ?? 0;
    if (have < declaredLimit(declaration, node)) {
      out.push(node);
      counts.set(node, have + 1);
    }
  }
  return out;
}
