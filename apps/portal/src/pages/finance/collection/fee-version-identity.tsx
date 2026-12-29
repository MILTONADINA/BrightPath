/**
 * B1229-AC5 and AC6: what a published fee version is and is for. Names repeat
 * and version numbers restart per fee, so the list, the button name and the
 * confirm view all carry the academic year, grade level and school, the
 * published time, a reference from the version's own id and its fee lines.
 * Nothing is summed.
 */
import Box from '@mui/material/Box';
import { formatCollectionMoney } from './collection-money';
import type { FeePolicyVersion, FeePolicyVersionRead } from './collection-types';

export const versionReference = (version: FeePolicyVersion): string => version.id.slice(-8);

/**
 * The year, grade level and school in words. `blocked` says why a version is not
 * issued from (AC6): the server issues only one school's version, and a version
 * the read did not fully name cannot be told from another.
 */
export function versionScope(version: FeePolicyVersionRead) {
  const year = version.academic_year_name;
  const grade = version.cohort_all_grades ? 'All grade levels' : version.cohort_grade_level_name;
  const school = version.organization_id === null ? 'All schools' : version.school_name;
  return {
    year: year || 'Academic year name not available',
    grade: grade || 'Grade level name not available',
    school: school || 'School name not available',
    blocked:
      version.organization_id === null
        ? 'A fee for all schools cannot be issued'
        : year && grade && school
          ? null
          : 'A name is missing, cannot issue',
  };
}

/** UTC to the second, the same for every reader. */
export const publishedText = (version: FeePolicyVersion): string => {
  const at = new Date(version.published_at ?? '');
  if (Number.isNaN(at.getTime())) return 'Publish time not recorded';
  return `${at.toISOString().slice(0, 19).replace('T', ' ')} UTC`;
};

const lineTexts = (version: FeePolicyVersion): string[] => {
  const texts = (version.lines ?? []).map((line) => {
    const { name, amount } = line;
    const money =
      typeof amount === 'string' && version.currency
        ? formatCollectionMoney({ amount, currency: version.currency })
        : 'Amount unavailable';
    return `${typeof name === 'string' ? name : 'Unnamed fee'}: ${money}`;
  });
  return texts.length > 0 ? texts : ['Fee lines unavailable'];
};

export function FeeLines({ version }: { version: FeePolicyVersion }) {
  return (
    <Box component="span" sx={{ display: 'block' }}>
      {lineTexts(version).map((text, index) => (
        <Box component="span" key={index} sx={{ display: 'block' }}>
          {text}
        </Box>
      ))}
    </Box>
  );
}
