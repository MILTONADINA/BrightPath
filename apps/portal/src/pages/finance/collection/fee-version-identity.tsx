/**
 * B1229-AC5: what tells one published fee version from another. Names repeat
 * and version numbers restart per fee, so the list, the button name and the
 * confirm view all carry the published time, a reference from the version's own
 * id and its fee lines. Nothing is summed.
 */
import Box from '@mui/material/Box';
import { formatCollectionMoney } from './collection-money';
import type { FeePolicyVersion } from './collection-types';

export const versionReference = (version: FeePolicyVersion): string => version.id.slice(-8);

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
