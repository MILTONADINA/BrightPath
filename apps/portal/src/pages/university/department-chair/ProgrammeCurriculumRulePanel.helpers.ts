import { type CurriculumRuleVersion } from '../../tvet/authority-rules/authorityRulesApi';

/** The governing rule is the programme's highest version; never a default. */
export function currentCurriculumRule(versions: CurriculumRuleVersion[]): CurriculumRuleVersion | null {
  return versions.reduce<CurriculumRuleVersion | null>(
    (best, v) => (!best || v.version_no > best.version_no ? v : best),
    null,
  );
}
