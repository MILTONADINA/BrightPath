import { useQuery } from '@tanstack/react-query';
import { fetchCertificationRuleVersions } from './authority-rules/authorityRulesApi';
import type { CertificationSelection, CertificationBinding } from './competency-certification-panel';

export const AUTHORITY_REQUIRED = 'AUTHORITY_REQUIRED';

/**
 * Resolves the latest certification rule version of the programme that is
 * bound to the selected regulator authority version. Versions bound to any
 * other regulator are never used, even when they are the programme's latest.
 */
export function useCertificationBinding(
  organizationId: string | null,
  selection: CertificationSelection,
): CertificationBinding {
  const { programmeId, regulator } = selection;
  const query = useQuery({
    queryKey: ['authority-rules', 'certification-rules', organizationId, programmeId],
    queryFn: () =>
      fetchCertificationRuleVersions(programmeId as string, { organizationId: organizationId as string }),
    enabled: !!organizationId && !!programmeId,
  });
  if (!programmeId) return { state: AUTHORITY_REQUIRED, reason: 'no_programme', loading: false, error: null };
  if (!regulator) return { state: AUTHORITY_REQUIRED, reason: 'no_regulator', loading: false, error: null };
  if (query.isLoading || query.isError) {
    return { state: AUTHORITY_REQUIRED, reason: 'no_rule', loading: query.isLoading, error: query.error };
  }
  const bound = (query.data?.items ?? [])
    .filter((v) => v.regulator_authority_version_id === regulator.id)
    .sort((a, b) => b.version_no - a.version_no)[0];
  if (!bound) return { state: AUTHORITY_REQUIRED, reason: 'no_rule', loading: false, error: null };
  return { state: 'BOUND', rule: bound, regulator, loading: false, error: null };
}
