import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Typography from "@mui/material/Typography";
import WorkspacePremiumOutlinedIcon from "@mui/icons-material/WorkspacePremiumOutlined";
import type { RecognitionAward } from "@/lib/api/recognition";

/** Motion is off when the user prefers reduced motion (Screen Requirements). */
export const REDUCED_MOTION_SX = {
  "@media (prefers-reduced-motion: reduce)": { transition: "none", animation: "none" },
} as const;

interface RecognitionBadgeTileProps {
  award: RecognitionAward;
  onShowHistory?: (award: RecognitionAward) => void;
}

/**
 * One recognition badge (feature 63 US-63.3, staff view). The badge has a text
 * alternative and a description of its criterion; a corrected award shows a
 * "Corrected" text marker with a link to its version history. No leaderboard,
 * streak counter or public rank. Text uses theme primary/secondary text on the
 * paper background (contrast >= 4.5:1) and every state is labelled in text.
 */
export function RecognitionBadgeTile({ award, onShowHistory }: RecognitionBadgeTileProps) {
  const altText = award.altText?.trim() || "Recognition badge (no text alternative provided)";
  const criterion = award.criterionDescription?.trim();
  return (
    <Box
      component="article"
      sx={{
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        p: 2,
        bgcolor: "background.paper",
        color: "text.primary",
        display: "flex",
        gap: 2,
        alignItems: "flex-start",
        ...REDUCED_MOTION_SX,
      }}
    >
      <Box role="img" aria-label={altText} sx={{ display: "flex", color: "text.primary" }}>
        <WorkspacePremiumOutlinedIcon aria-hidden sx={{ height: 40, width: 40 }} />
      </Box>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5, minWidth: 0 }}>
        <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 600 }}>
          {altText}
        </Typography>
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {criterion ? `Criterion: ${criterion}` : "Criterion description not provided for this badge."}
        </Typography>
        <Box sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
          <Typography variant="caption" sx={{ color: "text.secondary" }}>
            Version {award.versionNo}
          </Typography>
          {award.corrected ? (
            <>
              <Chip size="small" variant="outlined" label="Corrected" />
              {onShowHistory ? (
                <Button size="small" variant="text" onClick={() => onShowHistory(award)} sx={REDUCED_MOTION_SX}>
                  View correction history
                </Button>
              ) : null}
            </>
          ) : (
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              Original award
            </Typography>
          )}
        </Box>
      </Box>
    </Box>
  );
}
