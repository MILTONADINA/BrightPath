/**
 * Accessibility Settings Page (feature 08 FR-003, Screen Requirements:
 * accessibility settings). Only preference options backed by an EVIDENCED
 * release-profile cell render; an option without one is absent, not shown
 * disabled (INV-TRUTH-003). WCAG 2.2 AA behaviour of the portal itself is not
 * a preference and is never switched off here. Online-only.
 *
 * OPEN QUESTION: the claims projection has no fixed dimension key for
 * accessibility preferences; "accessibility" and "a11y_preference" are read,
 * with the preference key below as the cell subject. With neither present no
 * option renders (deny by default).
 */
import type { ElementType } from "react";
import Box from "@mui/material/Box";
import FormControlLabel from "@mui/material/FormControlLabel";
import Paper from "@mui/material/Paper";
import Switch from "@mui/material/Switch";
import Typography from "@mui/material/Typography";
import AccessibilityNewIcon from "@mui/icons-material/AccessibilityNew";
import ContrastIcon from "@mui/icons-material/Contrast";
import SlowMotionVideoIcon from "@mui/icons-material/SlowMotionVideo";
import TextFieldsIcon from "@mui/icons-material/TextFields";
import { PageHeader } from "@/components/shared/PageHeader";
import { useAccessibility } from "@/hooks/useAccessibility";
import { classifyCohortError } from "@/hooks/cohort-profiles/cohort-profiles-api";
import { useProfileEvidenceCells } from "@/hooks/cohort-profiles/useProfileEvidenceCells";
import {
  OnlineOnlyNotice,
  ProfileEvidenceGate,
} from "@/components/cohort-profiles/ProfileEvidenceGate";
import { profileLine } from "@/components/cohort-profiles/ProfileEvidenceGate.helpers";
import {
  CohortEmpty,
  CohortError,
  CohortLoading,
} from "@/pages/platform/cohort-profiles/CohortProfileStates";

interface PreferenceOption {
  key: string;
  label: string;
  description: string;
  icon: ElementType;
}

const ACCESSIBILITY_OPTIONS: readonly PreferenceOption[] = [
  { key: "large_text", label: "Large text", description: "Increase text size for readability", icon: TextFieldsIcon },
  { key: "high_contrast", label: "High contrast", description: "Use the high-contrast theme", icon: ContrastIcon },
  { key: "focus_indicators", label: "Stronger focus indicators", description: "Make the keyboard focus outline more visible", icon: AccessibilityNewIcon },
  { key: "keyboard_navigation", label: "Keyboard navigation aids", description: "Show keyboard shortcuts and skip links", icon: AccessibilityNewIcon },
  { key: "screen_reader_optimized", label: "Screen reader optimisation", description: "Reduce decorative content for screen readers", icon: AccessibilityNewIcon },
  { key: "reduce_motion", label: "Reduce motion", description: "Reduce animations and motion", icon: SlowMotionVideoIcon },
];

export default function AccessibilitySettingsPage() {
  const evidence = useProfileEvidenceCells();
  const { preferences, isLoading, updatePreference, isUpdating, error } = useAccessibility();
  const values = preferences as unknown as Record<string, boolean | undefined>;

  let body;
  if (evidence.state !== "ready") {
    body = (
      <ProfileEvidenceGate evidence={evidence} loadingLabel="Loading accessibility evidence">
        {null}
      </ProfileEvidenceGate>
    );
  } else if (isLoading) {
    body = <CohortLoading label="Loading your accessibility preferences" />;
  } else if (error) {
    body = <CohortError kind={classifyCohortError(error)} />;
  } else {
    const options = ACCESSIBILITY_OPTIONS.filter((o) =>
      evidence.isEvidenced("accessibility", o.key),
    );
    body = (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <Typography variant="body2">{profileLine(evidence.profile)}</Typography>
        {options.length === 0 ? (
          <CohortEmpty
            title="No accessibility preference is available yet"
            message="The release profile evidences no accessibility preference. The portal still follows its WCAG 2.2 AA baseline and your browser and system settings."
          />
        ) : (
          <Paper variant="outlined" component="section" aria-labelledby="a11y-prefs" sx={{ p: 2 }}>
            <Typography id="a11y-prefs" variant="h6" component="h2" sx={{ mb: 1 }}>
              Preferences
            </Typography>
            <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0, display: "flex", flexDirection: "column", gap: 2 }}>
              {options.map((option) => {
                const Icon = option.icon;
                const descriptionId = `a11y-${option.key}-description`;
                return (
                  <Box component="li" key={option.key} sx={{ display: "flex", alignItems: "center", gap: 2 }}>
                    <Icon aria-hidden="true" sx={{ color: "text.secondary" }} />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <FormControlLabel
                        control={
                          <Switch
                            checked={!!values[option.key]}
                            disabled={isUpdating}
                            inputProps={{ "aria-describedby": descriptionId }}
                            onChange={(_e, checked) => updatePreference({ [option.key]: checked })}
                          />
                        }
                        label={option.label}
                        labelPlacement="start"
                        sx={{ ml: 0, justifyContent: "space-between", width: "100%" }}
                      />
                      <Typography id={descriptionId} variant="body2" color="text.secondary">
                        {option.description}
                      </Typography>
                    </Box>
                  </Box>
                );
              })}
            </Box>
          </Paper>
        )}
      </Box>
    );
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      <PageHeader
        title="Accessibility settings"
        description="Preferences the release profile evidences"
      />
      {evidence.state !== "offline" && <OnlineOnlyNotice offline={false} />}
      {body}
    </Box>
  );
}
