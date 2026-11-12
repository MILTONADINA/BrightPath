/**
 * Feature 91: a version chip with a text label (state is never colour-only).
 */

import Chip from "@mui/material/Chip";
import type { TvetCompetencyUnitVersion } from "@/hooks/useTvet/competencyUnitVersions";

const STATE_LABEL: Record<TvetCompetencyUnitVersion["state"], string> = {
  draft: "draft",
  published: "published",
  superseded: "superseded",
};

export function UnitVersionChip({
  version,
}: {
  version: Pick<TvetCompetencyUnitVersion, "version_no" | "state">;
}) {
  const label = `v${version.version_no} - ${STATE_LABEL[version.state] ?? version.state}`;
  return (
    <Chip
      size="small"
      label={label}
      variant={version.state === "superseded" ? "outlined" : "filled"}
      color={version.state === "superseded" ? "default" : "primary"}
      aria-label={`Version ${version.version_no}, ${STATE_LABEL[version.state] ?? version.state}`}
    />
  );
}
