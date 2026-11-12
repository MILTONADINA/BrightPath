/**
 * Feature 91 (FR-014, US-91.8): catalogue of competency units, one row per
 * unit key showing its latest immutable version. Actions create a NEW version,
 * open the read-only history, or reference the exact version from a programme;
 * there is no edit-in-place or delete.
 */

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import type { TvetCompetencyUnitVersion } from "@/hooks/useTvet/competencyUnitVersions";
import { UnitVersionChip } from "./UnitVersionChip";

export interface UnitVersionsTableProps {
  units: TvetCompetencyUnitVersion[];
  onNewVersion: (base: TvetCompetencyUnitVersion) => void;
  onHistory: (unitKey: string) => void;
  onReference: (version: TvetCompetencyUnitVersion) => void;
}

function durationSummary(v: TvetCompetencyUnitVersion): string {
  const hours = v.hours ?? [];
  if (hours.length === 0) return "None declared";
  return hours.map((h) => `${h.component_key}: ${h.required} ${h.unit}`).join("; ");
}

export function UnitVersionsTable({ units, onNewVersion, onHistory, onReference }: UnitVersionsTableProps) {
  return (
    <TableContainer sx={{ overflowX: "auto" }}>
      <Table size="small" aria-label="Competency units, latest version">
        <TableHead>
          <TableRow>
            <TableCell>Unit key</TableCell>
            <TableCell>Version</TableCell>
            <TableCell>Components</TableCell>
            <TableCell>Durations</TableCell>
            <TableCell>Outcomes</TableCell>
            <TableCell sx={{ textAlign: "end" }}>Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {units.map((v) => {
            const superseded = v.state === "superseded";
            return (
              <TableRow key={v.id}>
                <TableCell sx={{ fontFamily: "monospace" }}>{v.unit_key}</TableCell>
                <TableCell>
                  <UnitVersionChip version={v} />
                </TableCell>
                <TableCell>{(v.components ?? []).join(", ")}</TableCell>
                <TableCell>{durationSummary(v)}</TableCell>
                <TableCell>{(v.learning_outcomes ?? []).length}</TableCell>
                <TableCell sx={{ textAlign: "end" }}>
                  <Box sx={{ display: "inline-flex", gap: 1, flexWrap: "wrap", justifyContent: "flex-end" }}>
                    <Button
                      size="small"
                      variant="contained"
                      onClick={() => onNewVersion(v)}
                      disabled={superseded}
                      aria-label={`New version of ${v.unit_key}`}
                      sx={{ minHeight: 48 }}
                    >
                      New version
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => onHistory(v.unit_key)}
                      aria-label={`Version history of ${v.unit_key}`}
                      sx={{ minHeight: 48 }}
                    >
                      History
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => onReference(v)}
                      aria-label={`Reference ${v.unit_key} version ${v.version_no} from a programme`}
                      sx={{ minHeight: 48 }}
                    >
                      Add to programme
                    </Button>
                  </Box>
                  {superseded && (
                    <Typography variant="caption" color="text.secondary" component="p">
                      A newer version exists. Open History, or reload to supersede the latest.
                    </Typography>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
