/**
 * Feature 61 FR-007 - read-only census tables. The gate value is written as
 * text; colour only repeats it. Counts and open reasons use real table
 * semantics (caption, column headers, row headers) for WCAG 2.2 AA.
 */
import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import type { CoverageCensusCounts, CoverageCensusResponse } from "./coverage-census-api";

const COUNT_LABELS: ReadonlyArray<[keyof CoverageCensusCounts, string]> = [
  ["unmapped_required_outcome", "Required outcomes not yet mapped to evidence"],
  ["missing_country_institution_evidence", "Country and institution cells without evidence"],
  ["required_cells", "Required census cells"],
  ["evidenced_cells", "Census cells with retained evidence"],
];

const GATE_TEXT: Record<CoverageCensusResponse["gate"], string> = {
  OPEN: "OPEN - full-platform completion is not proven",
  CLOSED: "CLOSED - every required cell has retained evidence",
};

export function CoverageGateSummary({ census }: { census: CoverageCensusResponse }) {
  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 2, mb: 2 }}>
      <Typography component="p" variant="subtitle1">
        Full-platform gate:{" "}
        <Box component="strong" data-testid="coverage-gate-text">
          {GATE_TEXT[census.gate] ?? census.gate}
        </Box>
      </Typography>
      <Chip
        label={census.gate}
        color={census.gate === "CLOSED" ? "success" : "warning"}
        variant="outlined"
        size="small"
        aria-hidden="true"
      />
      <Typography variant="body2" color="text.secondary">
        Evaluated at <time dateTime={census.evaluatedAt}>{census.evaluatedAt}</time>
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ wordBreak: "break-all" }}>
        Register digest: {census.registerDigest}
      </Typography>
    </Box>
  );
}

export function CoverageCountsTable({ counts }: { counts: CoverageCensusCounts }) {
  return (
    <TableContainer component={Paper} variant="outlined" sx={{ mb: 3 }}>
      <Table size="small" aria-label="Census counts">
        <caption>Census counts</caption>
        <TableHead>
          <TableRow>
            <TableCell scope="col">Measure</TableCell>
            <TableCell scope="col" align="right">
              Count
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {COUNT_LABELS.map(([key, label]) => (
            <TableRow key={key}>
              <TableCell component="th" scope="row">
                {label}
              </TableCell>
              <TableCell align="right">{counts[key]}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

export function CoverageOpenReasonsTable({
  reasons,
  offset,
}: {
  reasons: readonly string[];
  offset: number;
}) {
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table size="small" aria-label="Open reasons">
        <caption>Open reasons on this page</caption>
        <TableHead>
          <TableRow>
            <TableCell scope="col" sx={{ width: 80 }}>
              #
            </TableCell>
            <TableCell scope="col">Reason</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {reasons.length === 0 ? (
            <TableRow>
              <TableCell colSpan={2}>No open reasons on this page.</TableCell>
            </TableRow>
          ) : (
            reasons.map((reason, i) => (
              <TableRow key={`${offset + i}-${reason}`}>
                <TableCell component="th" scope="row">
                  {offset + i + 1}
                </TableCell>
                <TableCell sx={{ fontFamily: "monospace", wordBreak: "break-word" }}>{reason}</TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
