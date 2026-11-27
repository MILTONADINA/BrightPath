import type { ReasonEntry } from './ReasonListField';

export function reasonsComplete(reasons: ReasonEntry[], textMax: number, sourceMax?: number): boolean {
  return (
    reasons.length > 0 &&
    reasons.every((reason) => {
      const text = reason.text.trim();
      if (text.length === 0 || text.length > textMax) return false;
      if (sourceMax === undefined) return true;
      const source = reason.source_ref.trim();
      return source.length > 0 && source.length <= sourceMax;
    })
  );
}
