/**
 * Feature 55 - sortable, keyboard-accessible table of operation verdicts.
 * Each chain link shows a text status (Present / Missing / Stale) with an
 * icon; colour is never the only signal. The incompleteness reasons are the
 * evaluator's own reason codes, rendered in words.
 */
import Box from "@mui/material/Box";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TableSortLabel from "@mui/material/TableSortLabel";
import Typography from "@mui/material/Typography";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import HighlightOffIcon from "@mui/icons-material/HighlightOff";
import UpdateIcon from "@mui/icons-material/Update";
import {
  CHAIN_LINKS,
  STATUS_LABEL,
  describeReason,
  type LinkStatus,
  type OperationVerdict,
  type SortDirection,
  type SortKey,
} from "./operation-evidence-api";

const STATUS_ICON = {
  present: CheckCircleOutlineIcon,
  missing: HighlightOffIcon,
  stale: UpdateIcon,
} as const;

const STATUS_COLOR: Record<LinkStatus, string> = {
  present: "success.main",
  missing: "error.main",
  stale: "warning.main",
};

function LinkStatusLabel({ status }: { status: LinkStatus | undefined }) {
  const value: LinkStatus = status ?? "missing";
  const Icon = STATUS_ICON[value];
  return (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}>
      <Icon aria-hidden="true" sx={{ fontSize: 16, color: STATUS_COLOR[value] }} />
      <span>{STATUS_LABEL[value]}</span>
    </Box>
  );
}

const SORTABLE: Array<{ key: SortKey; label: string }> = [
  { key: "operation_id", label: "Operation" },
  { key: "acceptance", label: "Acceptance" },
  { key: "completion", label: "Completion" },
];

export interface OperationEvidenceTableProps {
  rows: readonly OperationVerdict[];
  sortKey: SortKey;
  direction: SortDirection;
  onSort: (key: SortKey) => void;
}

export function OperationEvidenceTable({
  rows,
  sortKey,
  direction,
  onSort,
}: OperationEvidenceTableProps) {
  return (
    <TableContainer>
      <Table size="small" aria-label="Operation evidence">
        <TableHead>
          <TableRow>
            {SORTABLE.map((column) => (
              <TableCell
                key={column.key}
                sortDirection={sortKey === column.key ? direction : false}
              >
                <TableSortLabel
                  active={sortKey === column.key}
                  direction={sortKey === column.key ? direction : "asc"}
                  onClick={() => onSort(column.key)}
                  sx={{ minHeight: 24 }}
                >
                  {column.label}
                </TableSortLabel>
              </TableCell>
            ))}
            {CHAIN_LINKS.map((link) => (
              <TableCell key={link} sx={{ textTransform: "capitalize" }}>
                {link}
              </TableCell>
            ))}
            <TableCell>Why incomplete</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.operation_id}>
              <TableCell component="th" scope="row">
                <Typography variant="body2" sx={{ fontFamily: "monospace" }}>
                  {row.operation_id}
                </Typography>
              </TableCell>
              <TableCell>
                {row.acceptance === "accepted" ? "Accepted" : "Incomplete"}
              </TableCell>
              <TableCell>
                {row.completion === "complete" ? "Complete" : "Incomplete"}
              </TableCell>
              {CHAIN_LINKS.map((link) => (
                <TableCell key={link}>
                  <LinkStatusLabel status={row.links[link]} />
                </TableCell>
              ))}
              <TableCell>
                {row.reasons.length === 0 ? (
                  "None"
                ) : (
                  <Box component="ul" sx={{ m: 0, pl: 2 }}>
                    {row.reasons.map((reason) => (
                      <li key={reason}>{describeReason(reason)}</li>
                    ))}
                  </Box>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
