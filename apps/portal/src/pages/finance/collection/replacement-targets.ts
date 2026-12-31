/**
 * FR-019.b: the fees a replacement may name, from the grant-held choices read
 * (structures and items of one school and year). A value is "kind:id".
 */
import { useCallback, useEffect, useState } from 'react';
import { readFeeChoices } from './fee-choices-api';
import { collectionRead } from './collection-online-only';
import { useFeeSession } from './use-fee-choices';

export type FeeKind = 'structure' | 'item';

export interface ReplaceableFee {
  kind: FeeKind;
  id: string;
  name: string;
  category: string;
  gradeName: string | null;
}

export const feeValue = (fee: { kind: FeeKind; id: string }) => `${fee.kind}:${fee.id}`;

export function replacesFields(value: string) {
  const [kind, id] = value.split(':');
  if (!id) return {};
  return kind === 'item' ? { replaces_fee_item_id: id } : { replaces_fee_structure_id: id };
}

const sameCategory = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Same category, never the fee itself. */
export const replaceableBy = (
  fee: { id?: string; category: string },
  all: ReplaceableFee[],
) => all.filter((other) => other.id !== fee.id && sameCategory(other.category, fee.category));

export type TargetStatus = 'waiting' | 'loading' | 'failed' | 'ready';

export function useReplacementTargets(school: string, year: string) {
  const { key } = useFeeSession();
  const wanted = key && school && year ? JSON.stringify([key, school, year]) : '';
  const [answer, setAnswer] = useState<{ key: string; fees: ReplaceableFee[] | null }>();
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!wanted) return;
    let active = true;
    void collectionRead(() => readFeeChoices(key, school, year))
      .then((choices) => {
        const of = (kind: FeeKind, rows: typeof choices.fee_items | typeof choices.fee_structures) =>
          rows
            .filter((row) => row.academic_year_id === year)
            .map((row) => ({
              kind, id: row.id, name: row.name, category: row.category, gradeName: row.grade_name,
            }));
        if (active) {
          setAnswer({
            key: wanted,
            fees: [...of('structure', choices.fee_structures), ...of('item', choices.fee_items)],
          });
        }
      })
      .catch(() => {
        if (active) setAnswer({ key: wanted, fees: null });
      });
    return () => { active = false; };
  }, [wanted, attempt, key, school, year]);

  const fees = answer?.key === wanted ? answer.fees : undefined;
  const status: TargetStatus = !wanted ? 'waiting'
    : fees === undefined ? 'loading' : fees === null ? 'failed' : 'ready';
  const retry = useCallback(() => {
    setAnswer(undefined);
    setAttempt((n) => n + 1);
  }, []);
  return { status, fees: fees ?? [], retry };
}
