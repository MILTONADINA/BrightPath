/**
 * The level-structure screen's three reads, under the rules of degradedRules.ts:
 * only an answer asked for in this online period is shown as current.
 */
import {
  fetchLevelStructureInForce,
  fetchLevelStructures,
  localePolicyErrorKind,
} from '@/lib/api/locale-policy';
import { useCurrentRead, useOnlinePeriod } from './degradedRules';
import { schoolVariants } from './schemaVariantsApi';

export function useLevelReads(organizationId: string | null) {
  const connection = useOnlinePeriod();
  const { online } = connection;
  const list = useCurrentRead(
    connection,
    ['locale-level-structures', organizationId],
    () => fetchLevelStructures(organizationId as string),
    Boolean(organizationId),
  );
  // The version in force today, decided on the school's calendar date (BP-GLOBAL-AC-006).
  const inForce = useCurrentRead(
    connection,
    ['locale-level-in-force', organizationId],
    () => fetchLevelStructureInForce(organizationId as string),
    Boolean(organizationId),
  );

  // Feature 24 SV-6: the choices are the published versions in force for this school.
  const variants = useCurrentRead(
    connection,
    ['locale-level-variants', organizationId],
    () => schoolVariants(organizationId as string, undefined, 100),
    Boolean(organizationId),
  );

  const answer = inForce.current ? inForce.query.data : undefined;
  const failed = online && inForce.query.isError && !inForce.query.isFetching;
  // A denied school keeps no protected rows on screen (feature 24, denied state).
  const denied = list.query.isError && localePolicyErrorKind(list.query.error) === 'denied';

  return {
    online,
    structures: list.query,
    inForce: inForce.query,
    rows: denied ? [] : (list.query.data?.data ?? []),
    listCurrent: list.current,
    answer,
    variants: variants.query,
    choices: variants.current ? (variants.query.data?.data ?? []) : [],
    variantsCurrent: variants.current,
    institutionType: variants.current ? variants.query.data?.institution_type : undefined,
    moreVariants: variants.current && Boolean(variants.query.data?.meta.nextCursor),
    checking: online && Boolean(organizationId) && !answer && !failed,
    failed,
  };
}
