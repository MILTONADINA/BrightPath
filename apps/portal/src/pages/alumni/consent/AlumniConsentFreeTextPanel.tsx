/**
 * BPB-ALUMNI-PROFILE-CONSENT FR-013 — biography, achievements and external
 * profile link on the staff consent record.
 *
 * - Biography and achievements render as plain text nodes only (never
 *   innerHTML), with `dir="auto"` and bidi isolation so a direction override
 *   cannot reorder surrounding text. Markup, `javascript:` text and URLs inside
 *   the text stay inert words: links are not clickable unless approved.
 * - Each achievement carries "Not verified" unless the server labels it
 *   VERIFIED.
 * - The external link becomes clickable only for the approved destination
 *   class on https and an approved host; otherwise it is not rendered.
 * - A field the alumnus has not granted to staff is simply absent from the
 *   server response and is shown as "Not shared with staff".
 */
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import VerifiedOutlinedIcon from '@mui/icons-material/VerifiedOutlined';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import type { AlumniConsentStaffRecord } from '@/lib/api/alumni-consent';
import { approvedExternalLink, plainTextFromServer } from './alumni-consent-view-model';
import { TARGET_SX } from './AlumniConsentSection.helpers';

const TEXT_SX = {
  whiteSpace: 'pre-wrap',
  overflowWrap: 'anywhere',
  unicodeBidi: 'isolate',
  m: 0,
} as const;

function VerificationChip({ verified }: { verified: boolean }) {
  return verified ? (
    <Chip size="small" variant="outlined" icon={<VerifiedOutlinedIcon aria-hidden="true" />} label="Verified" />
  ) : (
    <Chip size="small" variant="outlined" icon={<HelpOutlineIcon aria-hidden="true" />} label="Not verified" />
  );
}

const NOT_SHARED = 'Not shared with staff';

export function AlumniConsentFreeText({ record }: { record: AlumniConsentStaffRecord }) {
  const link = approvedExternalLink(record.external_profile);
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box>
        <Typography component="h4" variant="body2" sx={{ fontWeight: 500, mb: 0.5 }}>
          Biography
        </Typography>
        {record.biography ? (
          <Typography component="p" variant="body2" dir="auto" sx={TEXT_SX} data-testid="biography-text">
            {plainTextFromServer(record.biography.text)}
          </Typography>
        ) : (
          <Typography variant="body2" color="text.secondary">
            {NOT_SHARED}
          </Typography>
        )}
        <Typography variant="caption" color="text.secondary">
          Shown as plain text. Links in the biography are not clickable.
        </Typography>
      </Box>

      <Box>
        <Typography component="h4" variant="body2" sx={{ fontWeight: 500, mb: 0.5 }}>
          Achievements
        </Typography>
        {record.achievements.length > 0 ? (
          <Box component="ul" sx={{ m: 0, pl: 2.5, display: 'flex', flexDirection: 'column', gap: 1 }} aria-label="Achievements">
            {record.achievements.map((item, index) => (
              <Box component="li" key={index} data-testid="achievement">
                <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
                  <Typography component="span" variant="body2" dir="auto" sx={TEXT_SX}>
                    {plainTextFromServer(item.text)}
                  </Typography>
                  <VerificationChip verified={item.verified} />
                </Box>
              </Box>
            ))}
          </Box>
        ) : (
          <Typography variant="body2" color="text.secondary">
            {NOT_SHARED}
          </Typography>
        )}
      </Box>

      <Box>
        <Typography component="h4" variant="body2" sx={{ fontWeight: 500, mb: 0.5 }}>
          External profile
        </Typography>
        {link ? (
          <Link
            href={link}
            target="_blank"
            rel="noopener noreferrer nofollow"
            sx={{ ...TARGET_SX, display: 'inline-flex', alignItems: 'center' }}
          >
            LinkedIn profile (opens in a new tab)
          </Link>
        ) : (
          <Typography variant="body2" color="text.secondary">
            {record.external_profile ? 'Link not approved; not shown' : NOT_SHARED}
          </Typography>
        )}
      </Box>
    </Box>
  );
}
