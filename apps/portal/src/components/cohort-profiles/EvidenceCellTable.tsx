/**
 * Read-only table of profile evidence rows (feature 08 FR-001, FR-003). Each
 * row names its subject and its status in text plus icon. No row carries an
 * edit, enable or request control: none of those operations is enabled
 * (INV-TRUTH-003, FR-006).
 */
import type { ReactNode } from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import type { ProfileCellStatus } from "@/hooks/cohort-profiles/cohort-profiles-api";
import { EvidenceStatusChip } from "./EvidenceStatusChip";
import { EVIDENCE_STATUS_LABEL } from "./EvidenceStatusChip.helpers";

export interface EvidenceRow {
  key: string;
  name: string;
  code: string;
  status: ProfileCellStatus;
  /** Extra read-only columns, in the order of `extraColumns`. */
  extra?: ReactNode[];
}

export function EvidenceCellTable({
  id,
  title,
  rows,
  emptyMessage,
  extraColumns = [],
  statusLabels = EVIDENCE_STATUS_LABEL,
}: {
  id: string;
  title: string;
  rows: EvidenceRow[];
  emptyMessage: string;
  extraColumns?: string[];
  statusLabels?: Record<ProfileCellStatus, string>;
}) {
  const headingId = `evidence-${id}`;
  const evidenced = rows.filter((r) => r.status === "EVIDENCED").length;
  return (
    <Box component="section" aria-labelledby={headingId}>
      <Typography id={headingId} variant="h6" component="h2" sx={{ mb: 1 }}>
        {title} ({evidenced} of {rows.length} {statusLabels.EVIDENCED.toLowerCase()})
      </Typography>
      {rows.length === 0 ? (
        <Typography variant="body2" role="status">
          {emptyMessage}
        </Typography>
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small" aria-labelledby={headingId}>
            <TableHead>
              <TableRow>
                <TableCell scope="col">Name</TableCell>
                <TableCell scope="col">Code</TableCell>
                {extraColumns.map((col) => (
                  <TableCell scope="col" key={col}>
                    {col}
                  </TableCell>
                ))}
                <TableCell scope="col">Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.key}>
                  <TableCell
                    scope="row"
                    component="th"
                    sx={{ overflowWrap: "anywhere", maxWidth: 360 }}
                  >
                    {row.name}
                  </TableCell>
                  <TableCell>{row.code}</TableCell>
                  {extraColumns.map((col, i) => (
                    <TableCell key={col}>{row.extra?.[i] ?? "-"}</TableCell>
                  ))}
                  <TableCell>
                    <EvidenceStatusChip status={row.status} labels={statusLabels} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}
