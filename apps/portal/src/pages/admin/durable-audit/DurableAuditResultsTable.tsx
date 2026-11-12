import Chip from "@mui/material/Chip";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import type { DurableAuditFact } from "./durableAuditApi";
import {
  categoryLabel,
  occurredAtLabel,
  outcomePresentation,
  policyVersionLabel,
  purposeLabel,
  scopeLabel,
} from "./durableAuditPresentation";

/**
 * Audit results: category, scope, purpose, policy version and outcome only
 * (plus when it happened). Payload bodies, target references and intent ids
 * are deliberately not rendered.
 */
export function DurableAuditResultsTable({ rows }: { rows: DurableAuditFact[] }) {
  return (
    <TableContainer>
      <Table size="small" aria-label="Audit entries">
        <TableHead>
          <TableRow>
            <TableCell component="th" scope="col">When</TableCell>
            <TableCell component="th" scope="col">Category</TableCell>
            <TableCell component="th" scope="col">Scope</TableCell>
            <TableCell component="th" scope="col">Purpose</TableCell>
            <TableCell component="th" scope="col">Policy version</TableCell>
            <TableCell component="th" scope="col">Outcome</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((fact) => {
            const outcome = outcomePresentation(fact);
            return (
              <TableRow key={fact.audit_event_id} data-testid="audit-row">
                <TableCell>{occurredAtLabel(fact)}</TableCell>
                <TableCell>{categoryLabel(fact)}</TableCell>
                <TableCell sx={{ wordBreak: "break-all" }}>{scopeLabel(fact)}</TableCell>
                <TableCell>{purposeLabel(fact)}</TableCell>
                <TableCell>{policyVersionLabel(fact)}</TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    label={outcome.label}
                    color={outcome.color}
                    variant="outlined"
                  />
                  <Typography variant="caption" component="span" sx={{ display: "block", mt: 0.5 }}>
                    {outcome.detail}
                  </Typography>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
